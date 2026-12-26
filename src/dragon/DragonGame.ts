// Dragon Sky: fly your own dragon over a big 3D world. Breathe fire, pop goblin balloons, race through rings,
// beat the Thunder Zeppelin and rescue all 8 dragon eggs. It's harder than the other games!

import * as THREE from "three";
import { addTouchControls, TOUCH, type TouchControls } from "../core/touch";
import { toon } from "../sprout/look";
import {
  bake, buildBalloon, buildDragon, buildCoin, buildEgg, buildGlider, buildNest, buildRing, buildSkyIsland, buildZeppelin,
  DRAGON_KINDS, DRAGON_SKINS, SPARK_TEX, type DragonKind, type DragonRig, type ZeppelinRig,
} from "./models";

const WORLD = 1100;
const N = 220;
const SAVE_KEY = "dragon-sky-v1";
/** Shown on the title screen so you can tell if you have the newest version. */
const VERSION = "Version 1";
const EGGS_TOTAL = 8;
const BALLOONS = 30;
const BALLOON_EGG = 20;
const BOSS_EGGS = 4;
const BOSS_HP = 200;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// --- The land ---------------------------------------------------------------------------------

/** The closest distance from point c to the line from a to b. */
function segDist(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const ab = b.clone().sub(a), l2 = ab.lengthSq();
  const t = l2 > 0 ? clamp(c.clone().sub(a).dot(ab) / l2, 0, 1) : 0;
  return a.clone().addScaledVector(ab, t).distanceTo(c);
}

function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (hash2(ix, iz) * (1 - u) + hash2(ix + 1, iz) * u) * (1 - v) + (hash2(ix, iz + 1) * (1 - u) + hash2(ix + 1, iz + 1) * u) * v;
}
function fbm(x: number, z: number) {
  return vnoise(x, z) * 0.5 + vnoise(x * 2.03 + 17, z * 2.03 + 9) * 0.3 + vnoise(x * 4.1 + 3, z * 4.1 + 31) * 0.2;
}
/** Ground height: green valleys, tall rocky mountains with snow, lakes, and the sea all around. */
function terrainH(x: number, z: number) {
  const r = Math.hypot(x, z);
  let h = 18 + (fbm(x * 0.0035 + 3, z * 0.0035 - 7) - 0.5) * 80;
  const ridge = 1 - Math.abs(fbm(x * 0.006 + 11, z * 0.006 + 5) * 2 - 1);
  h += ridge ** 3 * 120 * smooth(90, 220, r);
  h += (14 - h) * smooth(95, 40, r);
  h -= smooth(420, 540, r) * 140;
  return h;
}

// --- Saving and upgrades ----------------------------------------------------------------------

const UPGRADES = [
  { id: "speed", name: "Faster Wings", emoji: "🪽", what: "Fly 12% faster", costs: [50, 100, 160] },
  { id: "fire", name: "Hotter Fire", emoji: "🔥", what: "Fireballs do more damage", costs: [70, 150] },
  { id: "rate", name: "Quick Fire", emoji: "⚡", what: "Shoot fireballs faster", costs: [60, 130] },
  { id: "hearts", name: "Extra Heart", emoji: "❤️", what: "One more heart", costs: [60, 110, 170] },
  { id: "magnet", name: "Coin Magnet", emoji: "🧲", what: "Pull in coins from farther away", costs: [40, 90] },
  { id: "lungs", name: "Big Lungs", emoji: "💨", what: "Boost for longer", costs: [50, 110] },
] as const;
type UpId = (typeof UPGRADES)[number]["id"];

interface Save {
  gems: number;
  eggs: string[];
  upg: Partial<Record<UpId, number>>;
  skin: number;
  kind: number;
  dlv: Partial<Record<DragonKind["key"], number>>;
  upEggs: number;
  eggAt: number;
  eggUsed: string[];
  team: "split" | "together";
  eggsFound?: number;
  owned: number[];
  popped: number[];
  taken: number[];
  boss: boolean;
  won: boolean;
  pos?: [number, number, number, number];
}
const freshSave = (): Save => ({ gems: 0, eggs: [], upg: {}, skin: 0, kind: 0, dlv: {}, upEggs: 0, eggAt: 0, eggUsed: [], team: "split", owned: [0], popped: [], taken: [], boss: false, won: false });

/** Cost to level up a dragon: it doubles every time (40, 80, 160, 320...) up to level 10. */
const DRAGON_LV_COSTS = Array.from({ length: 9 }, (_, i) => 40 * 2 ** i);

const EGG_NAMES: Record<string, string> = {
  ring0: "Meadow Ring Race", ring1: "Mountain Ring Race", ring2: "Storm Ring Race",
  sky0: "Sky Island Egg", sky1: "Sky Island Egg", sky2: "Sky Island Egg", goblins: "Goblin Hoard", boss: "Thunder Zeppelin",
};

// --- Things in the world ----------------------------------------------------------------------

interface Balloon { id: number; g: THREE.Group; anchor: THREE.Vector3; hp: number; cd: number; phase: number; color: number; flash: number }
interface Glider { g: THREE.Group; vel: THREE.Vector3; diving: boolean; t: number; slot: number }
interface Shot { o: THREE.Object3D; vel: THREE.Vector3; life: number }
interface Buddy { kind: DragonKind; rig: DragonRig; cd: number; side: [number, number, number]; flap: number; vel: THREE.Vector3; wander: THREE.Vector3; bubble?: THREE.Sprite; bubbleT: number; trickT: number }
interface Gem { id: number; m: THREE.Mesh; base: THREE.Vector3 }
interface Loose { o: THREE.Object3D; vel: THREE.Vector3; life: number; heart: boolean }
interface Course { rings: THREE.Mesh[]; pts: THREE.Vector3[]; time: number; egg: string; name: string }
interface Spark { s: THREE.Sprite; vel: THREE.Vector3; life: number; max: number; size: number; grow: boolean }
interface SkyIsle { pos: THREE.Vector3; r: number; egg?: string; eggObj?: THREE.Group }

const SKY_ISLES: Array<[number, number, number, number, string?]> = [
  [-260, 170, 120, 12, "sky0"], [300, 200, -220, 10, "sky1"], [-140, 240, -360, 11, "sky2"],
  [210, 150, 290, 13], [390, 210, 140, 9], [-390, 185, -90, 12], [40, 260, -120, 8],
];
const COURSES = [
  { x: 120, z: 95, a: 0.7, seed: 11, time: 30, name: "Meadow Ring Race" },
  { x: -210, z: 230, a: 2.5, seed: 22, time: 28, name: "Mountain Ring Race" },
  { x: 250, z: -150, a: -2.0, seed: 33, time: 26, name: "Storm Ring Race" },
];
const BOSS_CENTER = new THREE.Vector3(40, 190, -390);

export class DragonGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(64, 1, 0.3, 4000);
  private sun = new THREE.DirectionalLight(0xfff0d8, 1.9);
  private save: Save = freshSave();

  // You.
  private rig!: DragonRig;
  private pos = new THREE.Vector3(0, 30, 20);
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private speed = 30;
  private turnSmooth = 0;
  private stamina = 100;
  private hearts = 4;
  private hurtT = 0;
  private fireCd = 0;
  private jawT = 0;
  private flapT = 0;
  private mouseIdle = 9;
  private healT = 0;
  private boosting = false;
  private freeLook = false;
  private lookYaw = 0;
  private lookPitch = 0;
  private camDist = 14;
  private walking = false;
  private stuckT = 0;
  private flipT = 0;
  private flipDir = 1;
  private flipCd = 0;
  private walkT = 0;
  private landCd = 0;
  private landedOnce = false;
  private nestEgg?: THREE.Group;
  private regenT = 0;

  // The world.
  private nest!: THREE.Group;
  private babies: THREE.Group[] = [];
  private buddies: Buddy[] = [];
  private balloons: Balloon[] = [];
  private gliders: Glider[] = [];
  private shots: Shot[] = [];
  private gems: Gem[] = [];
  private loose: Loose[] = [];
  private courses: Course[] = [];
  private race?: { c: number; next: number; t: number };
  private isles: SkyIsle[] = [];
  private sparks: Spark[] = [];
  private sparkIdx = 0;
  private boss?: { rig: ZeppelinRig; hp: number; a: number; cd: number; spawnT: number; flash: number; mat: THREE.MeshToonMaterial };
  private gliderT = 8;

  // Shared shapes.
  private fireTex = SPARK_TEX;
  private ballGeo = new THREE.SphereGeometry(0.7, 12, 8);
  private ballMat = toon(0x2a2a35);
  private heartGeo = new THREE.SphereGeometry(0.8, 12, 8);
  private coinModel = buildCoin();

  // Controls and screens.
  private keys = new Set<string>();
  private mouseFire = false;
  private playing = false;
  private paused = false;
  private now = 0;
  private last = performance.now();
  private ui: Record<string, HTMLElement> = {};
  private mapBase!: HTMLCanvasElement;
  private mapCtx!: CanvasRenderingContext2D;
  private audio?: AudioContext;

  constructor(host: HTMLElement) {
    // Phones and tablets: no smooth edges and smaller shadows, so it runs smoothly.
    this.renderer = new THREE.WebGLRenderer({ antialias: !TOUCH });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";
    document.title = "Dragon Sky";

    this.loadSave();
    this.buildWorld();
    this.makeDragon();
    this.makeBuddies();
    this.buildUi();
    this.bindInput();
    this.touch = addTouchControls({
      stick: "arrows",
      buttons: [
        { label: "🔥<br>FIRE", code: "Space", color: "rgba(230,90,40,.6)" },
        { label: "BOOST", code: "ShiftLeft", color: "rgba(60,140,230,.5)" },
        { label: "FLIP", code: "KeyQ" },
      ],
      top: [{ label: "⏸ PAUSE", code: "KeyP" }],
    });
    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pagehide", () => this.writeSave());
    window.addEventListener("beforeunload", () => this.writeSave());
    document.addEventListener("visibilitychange", () => document.hidden && this.writeSave());
    setInterval(() => this.playing && this.writeSave(), 10000);
    this.placeCamera(1);
    requestAnimationFrame(() => this.frame());
  }

  // --- Building the world ---------------------------------------------------------------------

  private buildWorld() {
    const s = this.scene;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(2500, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `varying vec3 vP; void main(){
          vec3 top = vec3(0.24, 0.5, 0.86), hor = vec3(0.8, 0.9, 0.96);
          vec3 c = mix(hor, top, smoothstep(-0.05, 0.5, vP.y));
          vec3 sd = normalize(vec3(0.5, 0.55, -0.4));
          c += vec3(1.0, 0.9, 0.6) * pow(max(dot(vP, sd), 0.0), 60.0) * 0.8;
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    );
    sky.name = "sky";
    s.add(sky);
    s.fog = new THREE.Fog(0xcde4f4, 260, 1350);
    s.add(new THREE.HemisphereLight(0xdcefff, 0x5a6a4a, 1.15));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 500 });
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.06;
    s.add(this.sun, this.sun.target);

    // Ground with soft colors.
    const tg = new THREE.PlaneGeometry(WORLD, WORLD, N, N);
    tg.rotateX(-Math.PI / 2);
    const pos = tg.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = terrainH(x, z);
      pos.setY(i, h);
      const sl = Math.hypot(terrainH(x + 2, z) - terrainH(x - 2, z), terrainH(x, z + 2) - terrainH(x, z - 2)) / 4;
      const n = vnoise(x * 0.05, z * 0.05);
      if (h < 2.5) c.set(0xe8d49a);
      else if (h < 40) c.set(0x6cbc48).lerp(new THREE.Color(0x9ad060), n * 0.6);
      else if (h < 75) c.set(0x4f9a44).lerp(new THREE.Color(0x6a8a4a), n * 0.5);
      else if (h < 110) c.set(0x9a9488);
      else c.set(0xf4f8ff);
      if (sl > 0.75 && h > 3 && h < 110) c.lerp(new THREE.Color(0x8a8478), Math.min(1, (sl - 0.75) * 2));
      if (h < 0) c.set(0xb8a878);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    tg.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    tg.computeVertexNormals();
    const ground = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    s.add(ground);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshPhongMaterial({ color: 0x3a96d8, shininess: 80, specular: 0x88bbdd, transparent: true, opacity: 0.88 }));
    water.rotation.x = -Math.PI / 2;
    water.receiveShadow = true;
    s.add(water);

    // Forests.
    const r = rng(3);
    const round: THREE.Matrix4[] = [], pines: THREE.Matrix4[] = [], trunks: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let i = 0; i < 6000 && trunks.length < 1700; i++) {
      const x = (r() - 0.5) * WORLD * 0.95, z = (r() - 0.5) * WORLD * 0.95, h = terrainH(x, z);
      if (h < 3 || h > 85 || Math.hypot(x, z) < 30) continue;
      if (Math.hypot(terrainH(x + 3, z) - terrainH(x - 3, z), terrainH(x, z + 3) - terrainH(x, z - 3)) / 6 > 0.6) continue;
      if (fbm(x * 0.01 + 50, z * 0.01) < 0.42) continue;
      const k = 0.8 + r() * 0.7;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6);
      trunks.push(new THREE.Matrix4().compose(v.set(x, h + 2 * k, z), q, sc.set(k, k, k)));
      (h > 40 ? pines : round).push(new THREE.Matrix4().compose(v.set(x, h + (h > 40 ? 7 : 6) * k, z), q, sc.set(k, k, k)));
    }
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], tint?: number[]) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((mm, i) => {
        m.setMatrixAt(i, mm);
        if (tint) m.setColorAt(i, new THREE.Color(tint[i % tint.length]));
      });
      m.castShadow = true;
      m.receiveShadow = true;
      s.add(m);
    };
    inst(new THREE.CylinderGeometry(0.4, 0.6, 4, 6), toon(0x7a5236), trunks);
    inst(new THREE.IcosahedronGeometry(3.4, 1), new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toon(0).gradientMap }), round, [0x5cb84a, 0x4aa840, 0x78c850, 0xe8a040, 0xf0a0c0, 0x5cb84a]);
    inst(new THREE.ConeGeometry(2.8, 9, 7), new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toon(0).gradientMap }), pines, [0x3a8a4a, 0x2f7a40, 0x4a9a50]);

    // Clouds.
    const cl: THREE.Matrix4[] = [];
    for (let i = 0; i < 80; i++) {
      const cx = (r() - 0.5) * WORLD * 1.3, cz = (r() - 0.5) * WORLD * 1.3, cy = 230 + r() * 120;
      for (let k = 0; k < 6; k++) {
        const ks = 8 + r() * 10;
        cl.push(new THREE.Matrix4().compose(v.set(cx + (r() - 0.5) * 40, cy + r() * 6, cz + (r() - 0.5) * 25), q.identity(), sc.set(ks * 1.3, ks * 0.75, ks)));
      }
    }
    const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9aa8b8 }), cl.length);
    cl.forEach((m, i) => clouds.setMatrixAt(i, m));
    s.add(clouds);

    // Home nest, with baby dragons for every egg you rescue.
    this.nest = bake(buildNest());
    this.nest.position.set(0, terrainH(0, 0) - 0.3, 0);
    s.add(this.nest);
    for (let i = 0; i < this.save.eggs.length; i++) this.addBaby();

    // Floating sky islands.
    for (const [x, y, z, rad, egg] of SKY_ISLES) {
      const p = new THREE.Vector3(x, Math.max(y, terrainH(x, z) + 70), z);
      const g = bake(buildSkyIsland(rad));
      g.position.copy(p);
      s.add(g);
      const isle: SkyIsle = { pos: p, r: rad, egg };
      if (egg && !this.save.eggs.includes(egg)) {
        isle.eggObj = buildEgg([0xff7a4a, 0x4ab0ff, 0x8a5aff][Number(egg.slice(3))]);
        isle.eggObj.position.set(p.x, p.y + 0.6, p.z);
        s.add(isle.eggObj);
      }
      this.isles.push(isle);
    }

    // Ring races.
    COURSES.forEach((d, ci) => {
      const rr = rng(d.seed);
      let a = d.a, x = d.x, z = d.z, y = Math.max(terrainH(x, z), 0) + 28;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k < 12; k++) {
        if (k > 0) {
          a += (rr() - 0.5) * 1.2;
          let nx = x + Math.sin(a) * 55, nz = z + Math.cos(a) * 55;
          if (Math.hypot(nx, nz) > 430) {
            a += Math.PI * 0.7;
            nx = x + Math.sin(a) * 55;
            nz = z + Math.cos(a) * 55;
          }
          let floor = 0;
          for (let t = 0; t <= 1; t += 0.1) floor = Math.max(floor, terrainH(x + (nx - x) * t, z + (nz - z) * t));
          x = nx;
          z = nz;
          y = clamp(y + (rr() - 0.5) * 50, floor + 16, 300);
        }
        pts.push(new THREE.Vector3(x, y, z));
      }
      const rings = pts.map((p, k) => {
        const m = buildRing();
        m.material = (m.material as THREE.Material).clone();
        m.position.copy(p);
        if (k < pts.length - 1) m.lookAt(pts[k + 1]);
        else m.lookAt(p.clone().multiplyScalar(2).sub(pts[k - 1]));
        s.add(m);
        return m;
      });
      this.courses.push({ rings, pts, time: d.time, egg: `ring${ci}`, name: d.name });
    });
    this.showRings();

    // Goblin balloons.
    this.spawnBalloons();

    // Money in the air! Trails of gold coins all over the sky, and rings of coins around the sky islands.
    const gr = rng(7);
    const coinAt: THREE.Vector3[] = [];
    for (let t = 0; t < 45; t++) {
      const a = gr() * Math.PI * 2, d = 30 + gr() * 450, x = Math.cos(a) * d, z = Math.sin(a) * d, dir = gr() * Math.PI * 2;
      const y = Math.max(terrainH(x, z), 0) + 14 + gr() * 70;
      for (let k = 0; k < 6; k++) coinAt.push(new THREE.Vector3(x + Math.sin(dir) * k * 5, y + Math.sin((k / 5) * Math.PI) * 4, z + Math.cos(dir) * k * 5));
    }
    for (const isle of this.isles) for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      coinAt.push(new THREE.Vector3(isle.pos.x + Math.cos(a) * (isle.r + 7), isle.pos.y + 3, isle.pos.z + Math.sin(a) * (isle.r + 7)));
    }
    coinAt.forEach((p, k) => {
      const id = 1000 + k;
      if (this.save.taken.includes(id)) return;
      const m = this.coinModel.clone();
      m.position.copy(p);
      s.add(m);
      this.gems.push({ id, m, base: p });
    });

    // Sparkles and fire.
    for (let i = 0; i < 700; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.fireTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.visible = false;
      s.add(sp);
      this.sparks.push({ s: sp, vel: new THREE.Vector3(), life: 0, max: 1, size: 1, grow: false });
    }

    if (this.bossReady()) this.spawnBoss();
  }

  private makeDragon() {
    if (this.rig) this.scene.remove(this.rig.root);
    this.rig = buildDragon(DRAGON_SKINS[this.save.skin] ?? DRAGON_SKINS[0], this.kind());
    this.rig.root.rotation.order = "YXZ";
    this.rig.root.traverse((o) => ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).castShadow = true)));
    this.scene.add(this.rig.root);
  }

  private addBaby() {
    const i = this.babies.length;
    const b = bake(buildDragon(DRAGON_SKINS[(i + 1) % DRAGON_SKINS.length]).root);
    b.scale.setScalar(0.4);
    this.scene.add(b);
    this.babies.push(b);
  }

  // --- Saving ---------------------------------------------------------------------------------

  private loadSave() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Save | null;
      if (d) this.save = { ...freshSave(), ...d };
    } catch {
      /* start fresh */
    }
    if (this.save.pos) {
      const [x, y, z, yaw] = this.save.pos;
      this.pos.set(x, y, z);
      this.yaw = yaw;
    } else this.pos.set(0, terrainH(0, 0) + 12, 20);
    this.hearts = this.maxHearts();
    this.stamina = this.maxStamina();
  }

  private writeSave() {
    this.save.pos = [+this.pos.x.toFixed(1), +this.pos.y.toFixed(1), +this.pos.z.toFixed(1), +this.yaw.toFixed(2)];
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* no saving */
    }
  }

  private kind() {
    return DRAGON_KINDS[this.save.kind] ?? DRAGON_KINDS[0];
  }

  /** Turn into a different kind of dragon. */
  private transform(i: number) {
    if (i === this.save.kind || !DRAGON_KINDS[i]) return;
    this.save.kind = i;
    const k = this.kind();
    this.makeDragon();
    this.makeBuddies();
    this.hearts = Math.min(this.hearts, this.maxHearts());
    this.burst(this.pos, k.shotColor, 50, 16, 2);
    this.burst(this.pos, 0xffffff, 20, 8, 1.5);
    this.beep(300, 1200, 0.35, "sine", 0.08);
    this.toast(`${k.emoji} You turned into the <b>${k.name}</b>!<br><small>${k.what}</small>`);
  }

  /** Each dragon can be leveled up with coins: it sprays farther, and hits harder at levels 3 and 5. */
  private dlv(k: DragonKind) {
    return this.save.dlv?.[k.key] ?? 0;
  }
  private kindDmg(k: DragonKind) {
    const l = this.dlv(k);
    return k.dmg + Math.floor(l / 2);
  }
  private sprayFor(k: DragonKind) {
    const base = DragonGame.SPRAY[k.key];
    return { range: base.range * (1 + 0.1 * this.dlv(k)), cone: base.cone };
  }

  private lv(id: UpId) {
    return this.save.upg[id] ?? 0;
  }
  private maxHearts() {
    return 20 + this.lv("hearts") + this.kind().hearts;
  }
  private maxStamina() {
    return [100, 150, 200][this.lv("lungs")];
  }
  private fireDamage() {
    return this.kindDmg(this.kind()) + this.lv("fire");
  }
  private magnet() {
    return [6, 14, 24][this.lv("magnet")];
  }

  // --- Main loop ------------------------------------------------------------------------------

  private touch?: TouchControls;

  private frame() {
    requestAnimationFrame(() => this.frame());
    this.touch?.show(this.playing && !this.paused);
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    if (this.playing && !this.paused) {
      this.now += dt;
      this.update(dt);
    } else this.idleSpin(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** On the title screen and pause menu the camera slowly circles your dragon. */
  private idleSpin(dt: number) {
    this.animateDragon(dt, 0, 0);
    this.updateBuddies(dt, false);
    if (!this.playing) {
      const a = performance.now() / 6000;
      this.camera.position.set(this.pos.x + Math.sin(a) * 12, this.pos.y + 3, this.pos.z + Math.cos(a) * 12);
      this.camera.lookAt(this.pos);
    }
    this.moveSky();
  }

  private update(dt: number) {
    this.fly(dt);
    this.updateFire(dt);
    this.updateBuddies(dt, true);
    this.updateNestEgg(dt);
    this.updateBalloons(dt);
    this.updateGliders(dt);
    this.updateBoss(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    this.updateRace(dt);
    this.updateBabies(dt);
    this.updateSparks(dt);
    this.placeCamera(dt);
    this.updateHud();
  }

  // --- Flying ---------------------------------------------------------------------------------

  private fly(dt: number) {
    if (this.walking) {
      this.walk(dt);
      this.lifeStuff(dt);
      return;
    }
    const k = this.keys;
    const turn = (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) - (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0);
    const climb = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    this.yaw += turn * 1.7 * dt;
    this.turnSmooth += (turn + this.mouseTurn * 0.6 - this.turnSmooth) * Math.min(1, dt * 5);
    this.mouseTurn *= Math.max(0, 1 - dt * 8);
    this.mouseIdle += dt;
    if (climb) this.pitch += climb * 1.3 * dt;
    else if (this.mouseIdle > 0.6) this.pitch *= Math.max(0, 1 - dt * 1.1);
    this.pitch = clamp(this.pitch, -1.15, 1.15);

    const maxSt = this.maxStamina();
    this.boosting = (k.has("ShiftLeft") || k.has("ShiftRight")) && this.stamina > 0;
    this.stamina = clamp(this.stamina + (this.boosting ? -32 : 16) * dt, 0, maxSt);
    const base = 30 * (1 + 0.12 * this.lv("speed")) * this.kind().speed;
    const target = base * (this.boosting ? 1.85 : 1) - this.pitch * 14;
    this.speed += (target - this.speed) * Math.min(1, dt * 2.2);
    const fwd = this.forward();
    this.pos.addScaledVector(fwd, this.speed * dt);

    // The edge of the world: a storm pushes you back.
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > 560) {
      const back = Math.atan2(-this.pos.x, -this.pos.z);
      this.yaw += angleDiff(back, this.yaw) * Math.min(1, dt * 1.5);
      if (Math.floor(this.now * 2) % 6 === 0) this.toast("🌪️ A storm pushes you back! Too far!");
    }
    if (this.pos.y > 430) {
      this.pos.y = 430;
      this.pitch = Math.min(this.pitch, 0);
    }

    // Land on flat ground (but not on steep slopes) when flying low and level.
    this.landCd -= dt;
    const ground = this.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (ground && this.landCd <= 0 && !this.boosting && this.pitch < -0.03 && this.pos.y < ground.h + 3.2 && ground.slope < 0.5) {
      this.land(ground.h);
      this.lifeStuff(dt);
      return;
    }

    // Ground and sea.
    const g = terrainH(this.pos.x, this.pos.z);
    if (this.pos.y < g - 0.3) {
      // Somehow inside a mountain: pop out on top.
      this.pos.y = g + 3;
      this.pitch = 0.4;
    }
    if (g < 0 && this.pos.y < 1.2 && this.kind().key === "water") {
      this.pos.y = 1.2;
      this.pitch = Math.max(this.pitch, 0);
      if (Math.random() < 0.5) this.spark(this.pos.clone().add(new THREE.Vector3(0, -1, 0)), new THREE.Vector3((Math.random() - 0.5) * 8, 4, (Math.random() - 0.5) * 8), 0xc8f0ff, 1.2, 0.5);
    } else if (g < 0 && this.pos.y < 1.2) {
      this.pos.y = 1.8;
      this.pitch = 0.5;
      this.burst(this.pos, 0x9adfff, 26, 14, 1.4);
      // Shallow water near the beach is fine; only the deep sea hurts.
      if (g < -6) this.hurt("💦 Splash! Dragons don't like the deep sea!");
    } else if (this.pos.y < g + 1.8) {
      // Touching steep ground just lifts you up gently.
      this.pos.y = g + 1.8;
      this.pitch = Math.max(this.pitch, 0.15);
    }

    // Sky islands are solid.
    for (const isle of this.isles) {
      const dx = this.pos.x - isle.pos.x, dz = this.pos.z - isle.pos.z, d = Math.hypot(dx, dz);
      const top = isle.pos.y + 0.6, below = top - this.pos.y;
      if (d > isle.r + 2 || below > isle.r * 1.7 || below < -2) continue;
      if (below < 1.5) {
        this.pos.y = top + 1.8;
        this.pitch = Math.max(this.pitch, 0.05);
      } else {
        const rad = isle.r * (1 - below / (isle.r * 1.7)) + 1.5;
        if (d < rad) {
          const ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0;
          this.pos.x = isle.pos.x + ux * rad;
          this.pos.z = isle.pos.z + uz * rad;
        }
      }
    }

    this.lifeStuff(dt);
    this.animateDragon(dt, this.turnSmooth, climb);
  }

  /** Healing and other things that happen whether you fly or walk. */
  private lifeStuff(dt: number) {
    // Heal at home.
    if (Math.hypot(this.pos.x, this.pos.z) < 35 && this.pos.y < terrainH(0, 0) + 30) {
      this.healT += dt;
      if (this.healT > 0.4 && this.hearts < this.maxHearts()) {
        this.healT = 0;
        this.hearts++;
        this.burst(this.pos, 0xff6a8a, 10, 5, 1);
        this.beep(660, 990, 0.15);
      }
    }
    if (this.kind().key === "grass") {
      this.regenT += dt;
      if (this.regenT > 4 && this.hearts < this.maxHearts()) {
        this.regenT = 0;
        this.hearts++;
        this.burst(this.pos, 0x8aff6a, 10, 5, 1);
      }
    }
    if (this.hurtT > 0) this.hurtT -= dt;
  }

  /** The ground under a spot: flat sky island tops count too. Nothing over water. */
  private groundAt(x: number, z: number, y: number): { h: number; slope: number } | undefined {
    for (const isle of this.isles) {
      const top = isle.pos.y + 0.6;
      if (Math.hypot(x - isle.pos.x, z - isle.pos.z) < isle.r - 0.5 && y >= top - 2) return { h: top, slope: 0 };
    }
    const h = terrainH(x, z);
    if (h < 0.05) return undefined;
    const slope = Math.hypot(terrainH(x + 2, z) - terrainH(x - 2, z), terrainH(x, z + 2) - terrainH(x, z - 2)) / 4;
    return { h, slope };
  }

  private land(h: number) {
    this.walking = true;
    this.pos.y = h + 0.9;
    this.pitch = 0;
    this.speed = 0;
    this.roll = 0;
    this.burst(this.pos.clone().add(new THREE.Vector3(0, -0.8, 0)), 0xd8c8a0, 18, 6, 1.2);
    this.beep(180, 120, 0.15, "triangle", 0.06);
    if (!this.landedOnce) this.toast("🦶 You landed! <b>W/S</b> walk · <b>A/D</b> turn · <b>Shift</b> to fly again");
    this.landedOnce = true;
  }

  private takeOff() {
    this.walking = false;
    this.landCd = 1.5;
    this.pitch = 0.55;
    this.speed = 22;
    this.pos.y += 1.2;
    this.beep(300, 700, 0.2, "sine", 0.06);
  }

  /** Walking around on the ground after you land. */
  private walk(dt: number) {
    const k = this.keys;
    if (k.has("ShiftLeft") || k.has("ShiftRight")) {
      this.takeOff();
      return;
    }
    const turn = (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) - (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0);
    const mv = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    this.yaw += turn * 2.4 * dt;
    this.pitch = 0;
    this.speed = 0;
    this.boosting = false;
    this.stamina = Math.min(this.maxStamina(), this.stamina + 24 * dt);
    const v = mv * 9, feet = this.pos.y - 0.9;
    const nx = this.pos.x + Math.sin(this.yaw) * v * dt, nz = this.pos.z + Math.cos(this.yaw) * v * dt;
    const g = this.groundAt(nx, nz, this.pos.y);
    if (v !== 0 && g) {
      if (g.h < feet - 3) {
        // Walked off a cliff or the edge of a sky island: start flying.
        this.pos.x = nx;
        this.pos.z = nz;
        this.walking = false;
        this.landCd = 1.5;
        this.pitch = -0.2;
        this.speed = 18;
      } else if (g.slope < 0.55 && g.h < feet + 1.2) {
        this.pos.set(nx, g.h + 0.9, nz);
        this.stuckT = 0;
      } else this.stuckT += dt;
    } else if (v !== 0) this.stuckT += dt;
    // Blocked by a steep wall? Fly up and over it!
    if (this.stuckT > 0.5) {
      this.stuckT = 0;
      this.takeOff();
      this.toast("🪽 Too steep to walk! Up we go!");
      return;
    }
    this.walkT += Math.abs(v) * dt * 1.3;
    // Pick up the golden egg in your nest.
    if (this.nestEgg && Math.hypot(this.pos.x - this.nestEgg.position.x, this.pos.z - this.nestEgg.position.z) < 3.2) {
      this.scene.remove(this.nestEgg);
      this.nestEgg = undefined;
      this.save.eggsFound = this.goldenFound() + 1;
      this.save.upEggs++;
      this.save.eggAt = Date.now() + 120000;
      this.burst(this.pos, 0xffe070, 40, 12, 1.8);
      this.fanfare();
      const left = DRAGON_KINDS.length - this.goldenFound();
      this.toast(`✨🥚 You got a <b>Golden Upgrade Egg</b>! Use it in the shop to level up a dragon for FREE (once per dragon).<br><small>${left ? `${left} more will appear in your nest, one every 2 minutes.` : "That was the LAST golden egg!"}</small>`, 5000);
      this.writeSave();
    }
    this.animateDragon(dt, 0, 0);
  }

  /** How many golden eggs you have found so far (there are only 5, one per dragon). */
  private goldenFound() {
    return this.save.eggsFound ?? (this.save.upEggs ?? 0) + (this.save.eggUsed ?? []).length;
  }

  private updateNestEgg(dt: number) {
    if (!this.nestEgg && this.goldenFound() < DRAGON_KINDS.length && Date.now() >= (this.save.eggAt ?? 0)) {
      this.nestEgg = buildEgg(0xffc830);
      this.nestEgg.scale.setScalar(0.8);
      this.nestEgg.position.set(this.nest.position.x, this.nest.position.y + 0.8, this.nest.position.z);
      this.scene.add(this.nestEgg);
    }
    if (this.nestEgg) {
      this.nestEgg.rotation.y += dt * 1.5;
      this.nestEgg.getObjectByName("halo")!.scale.setScalar(1 + Math.sin(this.now * 4) * 0.15);
    }
  }

  private mouseTurn = 0;

  private forward(v = new THREE.Vector3()) {
    return v.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  private animateDragon(dt: number, turn: number, climb: number) {
    const r = this.rig;
    this.roll += (-turn * 0.75 - this.roll) * Math.min(1, dt * 5);
    r.root.position.copy(this.pos);
    r.root.rotation.set(-this.pitch, this.yaw, this.roll);
    this.flipCd -= dt;
    if (this.flipT > 0) {
      this.flipT = Math.max(0, this.flipT - dt);
      // A real flip: head over tail! Q flips backward (like a loop), E flips forward.
      const k = 1 - this.flipT / 0.7, spin = k * Math.PI * 2;
      r.root.rotation.x = -this.pitch - this.flipDir * spin;
      r.root.rotation.z = this.roll * (1 - Math.sin(k * Math.PI));
      r.root.position.y += Math.sin(k * Math.PI) * (this.walking ? 2.5 : 3.5);
      if (Math.random() < 0.6) this.spark(this.pos, new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6), this.kind().shotColor, 1.3, 0.5);
    }
    const gliding = !this.boosting && this.pitch < -0.35;
    const rate = this.boosting ? 13 : climb > 0 ? 9 : gliding ? 0 : 5.5;
    this.flapT += dt * rate;
    const amp = gliding ? 0.05 : 0.65;
    const w = Math.sin(this.flapT) * amp + (gliding ? 0.25 : 0.05);
    r.wingL.rotation.z = w;
    r.wingR.rotation.z = -w;
    r.body.position.y = -Math.sin(this.flapT) * 0.12 * (amp > 0.1 ? 1 : 0);
    r.tail.forEach((seg, i) => {
      seg.rotation.y = Math.sin(this.now * 3 - i * 0.7) * 0.16 + turn * 0.12;
      seg.rotation.x = this.pitch * 0.12;
    });
    r.head.rotation.y = turn * 0.2;
    if (this.walking) {
      const w2 = 0.35 + Math.sin(this.now * 2) * 0.03;
      r.wingL.rotation.z = w2;
      r.wingR.rotation.z = -w2;
      r.body.position.y = Math.abs(Math.sin(this.walkT)) * 0.12;
      r.body.rotation.z = Math.sin(this.walkT) * 0.06;
    } else r.body.rotation.z = 0;
    this.jawT -= dt;
    r.jaw.rotation.x = this.jawT > 0 ? 0.55 : 0;
    // Blink while hurt.
    r.root.visible = (this.hurtT <= 0 || Math.floor(this.hurtT * 12) % 2 === 0) && r.root.position.distanceTo(this.camera.position) > 3;
  }

  private placeCamera(dt: number) {
    // Hold the right mouse button to look around. Let go and the camera swings back behind you.
    if (!this.freeLook) {
      this.lookYaw *= Math.max(0, 1 - dt * 3);
      this.lookPitch *= Math.max(0, 1 - dt * 3);
    }
    const cp = this.pitch * 0.45 - this.lookPitch, cy = this.yaw + this.lookYaw;
    const dir = new THREE.Vector3(Math.sin(cy) * Math.cos(cp), Math.sin(cp), Math.cos(cy) * Math.cos(cp));
    const want = this.pos.clone().addScaledVector(dir, -this.camDist).add(new THREE.Vector3(0, this.camDist * 0.32, 0));
    this.camera.position.lerp(want, 1 - Math.exp(-dt * (this.freeLook ? 14 : 6)));
    const floor = Math.max(terrainH(this.camera.position.x, this.camera.position.z), 0) + 2;
    if (this.camera.position.y < floor) this.camera.position.y = floor;
    const looking = Math.min(1, (Math.abs(this.lookYaw) + Math.abs(this.lookPitch)) * 3);
    this.camera.lookAt(this.pos.clone().addScaledVector(this.forward(), 7 * (1 - looking)).add(new THREE.Vector3(0, 1.2, 0)));
    const fov = this.boosting ? 76 : 64;
    this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 4);
    this.camera.updateProjectionMatrix();
    this.moveSky();
    this.sun.position.copy(this.pos).add(new THREE.Vector3(120, 160, -100));
    this.sun.target.position.copy(this.pos);
  }

  private moveSky() {
    this.scene.getObjectByName("sky")!.position.copy(this.camera.position);
  }

  /** Do a flip! While flipping, nothing can hurt you. */
  private flip(dir: number) {
    if (this.flipCd > 0) return;
    this.flipT = 0.7;
    this.flipCd = 0.9;
    this.flipDir = dir;
    this.beep(400, 1200, 0.25, "sine", 0.06);
  }

  private hurt(msg: string) {
    if (this.hurtT > 0) return;
    if (this.flipT > 0) {
      this.toast("🤸 Dodged it with a flip!");
      this.burst(this.pos, 0xffffff, 12, 8, 1);
      return;
    }
    if (Math.random() < this.kind().block) {
      this.hurtT = 0.8;
      this.burst(this.pos, 0xc8b89a, 14, 8, 1.2);
      this.beep(150, 120, 0.15, "square", 0.05);
      this.toast("🪨 Your rock skin blocked it!");
      return;
    }
    this.hearts--;
    this.hurtT = 1.5;
    this.beep(220, 90, 0.3);
    this.flashScreen();
    if (this.hearts <= 0) this.faint();
    else this.toast(msg);
  }

  private faint() {
    const lost = Math.min(10, this.save.gems);
    this.save.gems -= lost;
    this.toast(`😵 You fainted${lost ? ` and dropped ${lost} coins` : ""}! Back to the nest...`);
    this.pos.set(0, terrainH(0, 0) + 12, 20);
    this.yaw = 0;
    this.pitch = 0.2;
    this.speed = 20;
    this.hearts = this.maxHearts();
    this.stamina = this.maxStamina();
    this.hurtT = 2.5;
    this.walking = false;
    if (this.race) this.endRace(false);
    for (const g of this.gliders) this.scene.remove(g.g);
    this.gliders = [];
    for (const sh of this.shots) sh.life = 0;
    this.camera.position.copy(this.pos).add(new THREE.Vector3(0, 6, -14));
  }

  // --- Fire! ----------------------------------------------------------------------------------

  private updateFire(dt: number) {
    this.fireCd -= dt;
    const firing = this.keys.has("Space") || this.keys.has("KeyF") || this.keys.has("KeyJ") || this.mouseFire;
    if (!firing) {
      this.sprayT = 0;
      return;
    }
    const kind = this.kind(), sp = this.sprayFor(kind);
    const head = this.rig.head.localToWorld(new THREE.Vector3(0, -0.1, 1.0));
    const dir = this.forward();
    // A big flamethrower spray pours out while you hold the button!
    this.jawT = 0.12;
    this.flames(head, dir, kind, sp, this.speed, Math.round(dt * 260));
    this.sprayT -= dt;
    if (this.sprayT <= 0) {
      this.sprayT = 0.12;
      this.beep(kind.key === "storm" ? 1600 : kind.key === "ice" ? 1200 : kind.key === "water" ? 400 : kind.key === "grass" ? 800 : 250, 100, 0.12, kind.key === "storm" ? "square" : "sawtooth", 0.02);
    }
    if (this.fireCd > 0) return;
    // Everything inside the spray gets hurt a little bit, many times a second.
    this.fireCd = [0.25, 0.19, 0.14][this.lv("rate")] * kind.rate;
    if (this.sprayHit(head, dir, sp, this.fireDamage())) this.hitMark();
  }

  private sprayT = 0;

  /** How far each dragon's spray reaches and how wide it spreads. */
  private static SPRAY: Record<DragonKind["key"], { range: number; cone: number }> = {
    fire: { range: 40, cone: 0.28 },
    ice: { range: 34, cone: 0.45 },
    storm: { range: 54, cone: 0.16 },
    water: { range: 32, cone: 0.55 },
    grass: { range: 36, cone: 0.3 },
  };

  private static FLAME_COLORS: Record<DragonKind["key"], number[]> = {
    fire: [0xffe070, 0xffa030, 0xff6020, 0xff3a10],
    ice: [0xffffff, 0xbfe8ff, 0x8ad8ff, 0x5ab0ff],
    storm: [0xffffff, 0xfff4a0, 0xffe040, 0xa0a0ff],
    water: [0xffffff, 0xa8e8ff, 0x5ab8ff, 0x2a7ae8],
    grass: [0xe8ff90, 0xa8ff60, 0x5ad840, 0xff9ac8],
  };

  /** Flamethrower sparks: they shoot forward, spread out into a cone and grow as they fade. */
  private flames(at: THREE.Vector3, dir: THREE.Vector3, kind: DragonKind, sp: { range: number; cone: number }, carrier: number, n: number) {
    const cols = DragonGame.FLAME_COLORS[kind.key];
    const life = 0.45, fast = sp.range / life;
    for (let i = 0; i < n; i++) {
      const v = dir.clone().multiplyScalar(carrier + fast * (0.75 + Math.random() * 0.35));
      const spread = fast * sp.cone * 0.8;
      v.x += (Math.random() - 0.5) * spread;
      v.y += (Math.random() - 0.5) * spread;
      v.z += (Math.random() - 0.5) * spread;
      const p = at.clone().addScaledVector(dir, Math.random() * 1.5);
      this.spark(p, v, cols[Math.floor(Math.random() * cols.length)], 0.9 + Math.random() * 0.9, life * (0.8 + Math.random() * 0.3), true);
    }
  }

  /** Is this point inside a spray cone? */
  private inSpray(head: THREE.Vector3, dir: THREE.Vector3, sp: { range: number; cone: number }, at: THREE.Vector3, pad: number) {
    const to = at.clone().sub(head), along = to.dot(dir);
    if (along < -pad || along > sp.range + pad) return false;
    const perp = to.addScaledVector(dir, -along).length();
    return perp < 1.5 + Math.max(0, along) * sp.cone + pad;
  }

  /** Hurt everything inside the spray. Returns true if something got hit. */
  private sprayHit(head: THREE.Vector3, dir: THREE.Vector3, sp: { range: number; cone: number }, dmg: number) {
    let hit = false;
    for (const b of [...this.balloons]) {
      if (this.inSpray(head, dir, sp, b.g.position.clone().add(new THREE.Vector3(0, 5, 0)), 3.5) || this.inSpray(head, dir, sp, b.g.position, 1.5)) {
        hit = true;
        this.damageBalloon(b, dmg);
      }
    }
    for (let g = this.gliders.length - 1; g >= 0; g--) {
      if (this.inSpray(head, dir, sp, this.gliders[g].g.position, 2)) {
        hit = true;
        this.killGlider(g, true);
      }
    }
    if (this.boss) {
      const root = this.boss.rig.root;
      for (const z of [-15, -7, 0, 7, 15]) {
        if (this.inSpray(head, dir, sp, root.localToWorld(new THREE.Vector3(0, 0, z)), 7.5)) {
          hit = true;
          this.hitBoss(dmg);
          break;
        }
      }
    }
    return hit;
  }

  // --- Your dragon team ------------------------------------------------------------------------

  /** The other 4 dragons fly next to you and spray goblins too! */
  private makeBuddies() {
    for (const b of this.buddies) this.scene.remove(b.rig.root);
    const sides: Array<[number, number, number]> = [[-8, 0, 2], [8, 0, 2], [-15, 2, -1], [15, 2, -1]];
    this.buddies = DRAGON_KINDS.filter((_, i) => i !== this.save.kind).map((kind, i) => {
      const rig = buildDragon(DRAGON_SKINS[0], kind);
      rig.root.rotation.order = "YXZ";
      rig.root.scale.setScalar(0.85);
      rig.root.position.copy(this.pos);
      this.scene.add(rig.root);
      return { kind, rig, cd: 1 + i * 0.4, side: sides[i], flap: i * 2, vel: new THREE.Vector3(), wander: this.pos.clone(), bubbleT: 0, trickT: 0 };
    });
  }

  private updateBuddies(dt: number, fight: boolean) {
    const fwd = this.forward(), right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    this.buddies.forEach((b, i) => {
      const r = b.rig;
      const split = fight && this.save.team === "split";
      let headYaw = this.yaw, headPitch = this.pitch;
      if (split) {
        // On their own: each dragon hunts its own goblin balloon, or explores if there are none left.
        const goal = this.buddyGoal(b, i);
        const to = goal.clone().sub(r.root.position), d = to.length();
        b.vel.lerp(to.normalize().multiplyScalar(Math.min(34, d * 1.5)), Math.min(1, dt * 1.5));
        r.root.position.addScaledVector(b.vel, dt);
        const p = r.root.position;
        p.y = Math.max(p.y, Math.max(terrainH(p.x, p.z), 0) + 6);
        if (b.vel.lengthSq() > 1) {
          headYaw = Math.atan2(b.vel.x, b.vel.z);
          headPitch = Math.atan2(b.vel.y, Math.hypot(b.vel.x, b.vel.z));
        }
      } else {
        const want = this.pos.clone().addScaledVector(right, -b.side[0]).add(new THREE.Vector3(0, b.side[1] + Math.sin(this.now * 2 + i) * 0.6, 0)).addScaledVector(fwd, b.side[2]);
        const far = r.root.position.distanceTo(want);
        // Coming back from far away: fly fast to catch up.
        if (far > 30) {
          r.root.position.addScaledVector(want.clone().sub(r.root.position).normalize(), Math.min(far, (this.speed + 40 + far * 1.5) * dt));
          headYaw = Math.atan2(want.x - r.root.position.x, want.z - r.root.position.z);
        } else r.root.position.lerp(want, Math.min(1, dt * 3));
        b.vel.set(0, 0, 0);
      }
      if (b.bubble) {
        b.bubbleT -= dt;
        b.bubble.visible = b.bubbleT > 0;
      }
      // Never let the camera end up inside a dragon.
      r.root.visible = r.root.position.distanceTo(this.camera.position) > 6;
      b.flap += dt * (this.boosting ? 12 : 6);
      const w = Math.sin(b.flap) * 0.6 + 0.05;
      r.wingL.rotation.z = w;
      r.wingR.rotation.z = -w;
      r.tail.forEach((seg, k) => (seg.rotation.y = Math.sin(this.now * 3 - k * 0.7 + i) * 0.16));
      const sp = this.sprayFor(b.kind);
      const head = r.head.localToWorld(new THREE.Vector3(0, -0.1, 1.0));
      const t = fight ? this.nearestEnemy(head, sp.range + 6) : undefined;
      // Turn to face a goblin and spray it!
      let yaw = headYaw, pitch = headPitch;
      if (t) {
        const to = t.at.clone().sub(head);
        yaw = Math.atan2(to.x, to.z);
        pitch = Math.atan2(to.y, Math.hypot(to.x, to.z));
      }
      r.root.rotation.y += angleDiff(yaw, r.root.rotation.y) * Math.min(1, dt * 8);
      r.root.rotation.x += (-pitch - r.root.rotation.x) * Math.min(1, dt * 8);
      r.root.rotation.z = split ? 0 : this.roll * 0.8;
      if (b.trickT > 0) {
        // Doing a trick: a big barrel roll!
        b.trickT -= dt;
        r.root.rotation.z = (2 - b.trickT) * Math.PI * 2;
        if (Math.random() < 0.3) this.spark(r.root.position, new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6), b.kind.shotColor, 1.4, 0.6);
      }
      r.jaw.rotation.x = t ? 0.55 : 0;
      if (!t) return;
      const dir = new THREE.Vector3(Math.sin(r.root.rotation.y) * Math.cos(-r.root.rotation.x), Math.sin(-r.root.rotation.x), Math.cos(r.root.rotation.y) * Math.cos(-r.root.rotation.x));
      this.flames(head, dir, b.kind, sp, this.speed, Math.round(dt * 160));
      b.cd -= dt;
      if (b.cd > 0) return;
      b.cd = 0.3 * b.kind.rate;
      this.sprayHit(head, dir, sp, this.kindDmg(b.kind));
    });
  }

  /** Where a dragon on its own wants to go: circling its own goblin balloon, or exploring. */
  private buddyGoal(b: Buddy, i: number) {
    const mine = this.balloons.filter((_, k) => k % this.buddies.length === i);
    const pool = mine.length ? mine : this.balloons;
    let best: Balloon | undefined, bd = Infinity;
    for (const bl of pool) {
      const d = bl.g.position.distanceTo(b.rig.root.position);
      if (d < bd) {
        bd = d;
        best = bl;
      }
    }
    if (best) {
      const a = this.now * 0.6 + i * 1.6;
      return best.g.position.clone().add(new THREE.Vector3(Math.cos(a) * 18, 6, Math.sin(a) * 18));
    }
    if (b.wander.distanceTo(b.rig.root.position) < 15) {
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 380;
      b.wander.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      b.wander.y = Math.max(terrainH(b.wander.x, b.wander.z), 0) + 40;
    }
    return b.wander;
  }

  private chatOpen = false;
  private chatUnlock = false;

  /** Type a message to your dragons. */
  private openChat() {
    this.chatOpen = true;
    if (document.pointerLockElement) {
      this.chatUnlock = true;
      document.exitPointerLock();
    }
    this.keys.clear();
    this.mouseFire = false;
    this.ui.chat.style.display = "flex";
    const input = this.ui.chat.querySelector("input")!;
    input.value = "";
    setTimeout(() => input.focus(), 0);
  }

  private closeChat() {
    this.chatOpen = false;
    this.keys.clear();
    this.ui.chat.style.display = "none";
    (this.ui.chat.querySelector("input") as HTMLInputElement).blur();
  }

  /** Your dragons understand what you say and answer you! */
  private talk(msg: string) {
    const m = ` ${msg.toLowerCase().replace(/[^a-z0-9 ]/g, " ")} `;
    // Whole words only, so "good" isn't "go" and "nice" isn't "ice". Words ending in * can have more letters after.
    const has = (...w: string[]) => w.some((x) => (x.endsWith("*") ? new RegExp(` ${x.slice(0, -1)}`) : new RegExp(` ${x} `)).test(m));
    const names: Record<string, string[]> = { fire: ["fire"], ice: ["ice", "icy"], storm: ["lightning", "storm", "electric*"], water: ["water"], grass: ["grass"] };
    const named = this.buddies.filter((b) => has(...names[b.kind.key]));
    const who = named.length ? named : this.buddies;
    const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];
    this.log(`🗣️ You: "${msg}"`);
    if (has("com*", "bac*", "here", "regat*", "regro*", "foll*", "folo*", "toget*", "retur*", "gath*", "stay", "stop", "help", "protect*", "defend*", "with")) {
      this.save.team = "together";
      this.writeSave();
      this.renderTeam();
      who.forEach((b) => this.say(b, pick(["Coming! 🤝", "On my way!", "Right behind you!", "Wait for me!"])));
      this.beep(500, 800, 0.3, "sine", 0.08);
    } else if (has("spli*", "spil*", "hunt*", "go", "gone", "spread*", "expl*", "attac*", "atac*", "atak*", "fight*", "leave", "sep*", "scat*", "away", "get", "kill*", "find*", "search*")) {
      this.save.team = "split";
      this.writeSave();
      this.renderTeam();
      who.forEach((b) => this.say(b, pick(["Let's get those goblins! 🗺️", "I'll find a balloon!", "Off I go!", "Goblin hunting time!"])));
      this.beep(700, 1000, 0.3, "sine", 0.08);
    } else if (has("trick*", "flip*", "spin*", "danc*", "loop*", "roll*", "show*")) {
      who.forEach((b) => {
        b.trickT = 2;
        this.say(b, pick(["Watch this! 🤸", "Wheee! 🌀", "Look at me!", "Ta-da! ✨"]));
      });
      this.fanfare();
    } else if (has("hi", "hello", "hey", "yo", "sup")) who.forEach((b) => this.say(b, pick(["Hi! 👋", "Hello friend!", "Hey hey!", "Rawr! Hi!"])));
    else if (has("thank*", "good", "nice", "great", "awesome", "cool", "love*", "yay")) who.forEach((b) => this.say(b, pick(["Thank you! 😊", "We love you too! 💖", "Yay! 🎉", "You're the best!"])));
    else if (has("how")) who.forEach((b) => this.say(b, pick(["I feel great!", "Flying is fun!", "Super! ✨", "Ready for goblins!"])));
    else if (has("egg", "eggs")) who.forEach((b) => this.say(b, `${this.save.eggs.length} of ${EGGS_TOTAL} eggs saved!`));
    else who.forEach((b) => this.say(b, pick(["Rawr! 🐉", "Huh? 🤔", "Say 'come back' or 'split up'!", "Let's fly!", `${b.kind.emoji} ${b.kind.emoji} ${b.kind.emoji}`])));
  }

  /** Add a line to the chat log at the bottom of the screen. It fades after a while. */
  private log(html: string) {
    const d = this.el("div", { padding: "6px 14px", borderRadius: "12px", background: "rgba(20,30,60,0.8)", fontWeight: "800", fontSize: "18px", transition: "opacity 0.6s", textShadow: "0 1px 2px #000" }, html, this.ui.log);
    while (this.ui.log.children.length > 6) this.ui.log.firstChild!.remove();
    setTimeout(() => (d.style.opacity = "0"), 9000);
    setTimeout(() => d.remove(), 9700);
  }

  /** A speech bubble over a dragon's head. */
  private say(b: Buddy, text: string) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.font = "bold 44px 'Trebuchet MS', sans-serif";
    const w = Math.min(500, g.measureText(text).width + 50);
    g.fillStyle = "#fff";
    g.strokeStyle = "#2a2f3a";
    g.lineWidth = 6;
    const x0 = (512 - w) / 2, x1 = x0 + w, rr = 30;
    g.beginPath();
    g.moveTo(x0 + rr, 8);
    g.arcTo(x1, 8, x1, 98, rr);
    g.arcTo(x1, 98, x0, 98, rr);
    g.lineTo(272, 98);
    g.lineTo(256, 122);
    g.lineTo(240, 98);
    g.arcTo(x0, 98, x0, 8, rr);
    g.arcTo(x0, 8, x1, 8, rr);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#2a2f3a";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 256, 55, 480);
    if (b.bubble) b.rig.root.remove(b.bubble);
    // Bubbles stay the same size on screen, so you can read them even when the dragon is far away.
    b.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, sizeAttenuation: false }));
    b.bubble.scale.set(0.24, 0.06, 1);
    b.bubble.position.set(0, 4, 0);
    b.bubble.renderOrder = 10;
    b.rig.root.add(b.bubble);
    b.bubbleT = 4;
    this.log(`${b.kind.emoji} <b>${b.kind.name}:</b> "${text}"`);
  }

  private renderTeam() {
    const t = this.ui.team;
    t.innerHTML = "";
    this.el("div", { fontWeight: "900", fontSize: "15px", textShadow: "0 1px 3px rgba(0,0,0,0.6)" }, "📣 Your dragon team", t);
    const together = this.save.team === "together";
    const a = this.button(t, "<b>R</b> 🤝 Come back to me", () => this.setTeam("together"), together ? "#ffb020" : "#5a6ad8");
    const b = this.button(t, "<b>T</b> 🗺️ Split up &amp; hunt", () => this.setTeam("split"), !together ? "#ffb020" : "#3a8a5a");
    const c = this.button(t, "<b>C</b> or <b>Enter</b> 💬 Talk to them", () => this.openChat(), "#c86ae8");
    for (const x of [a, b, c]) {
      x.style.fontSize = "16px";
      x.style.padding = "8px 12px";
      x.style.textAlign = "left";
    }
  }

  /** Talk to your dragon team. */
  private setTeam(mode: "split" | "together") {
    this.save.team = mode;
    this.writeSave();
    this.renderTeam();
    for (const b of this.buddies) this.say(b, mode === "split" ? "Goblin hunting time! 🗺️" : "Coming! 🤝");
    const faces = this.buddies.map((b) => b.kind.emoji).join("");
    this.toast(mode === "split" ? `${faces} "OK! We'll go hunt goblins!" 🗺️` : `${faces} "Coming, we're on our way!" 🤝`);
    this.beep(mode === "split" ? 700 : 500, mode === "split" ? 1000 : 800, 0.3, "sine", 0.08);
  }

  private nearestEnemy(from: THREE.Vector3, range: number): { obj: THREE.Object3D; off: number; at: THREE.Vector3 } | undefined {
    let best = range, out: { obj: THREE.Object3D; off: number; at: THREE.Vector3 } | undefined;
    const check = (obj: THREE.Object3D, off: number) => {
      const at = obj.position.clone().add(new THREE.Vector3(0, off, 0)), d = at.distanceTo(from);
      if (d < best) {
        best = d;
        out = { obj, off, at };
      }
    };
    for (const b of this.balloons) check(b.g, 3.5);
    for (const g of this.gliders) check(g.g, 0.5);
    if (this.boss) check(this.boss.rig.root, 0);
    return out;
  }

  // --- Goblins ---------------------------------------------------------------------------------

  private updateBalloons(dt: number) {
    for (const b of this.balloons) {
      b.phase += dt;
      b.g.position.set(b.anchor.x + Math.cos(b.phase * 0.25) * 9, b.anchor.y + Math.sin(b.phase * 1.1) * 1.2, b.anchor.z + Math.sin(b.phase * 0.25) * 9);
      const dx = this.pos.x - b.g.position.x, dz = this.pos.z - b.g.position.z, d = Math.hypot(dx, dz, this.pos.y - b.g.position.y);
      b.g.rotation.y += angleDiff(Math.atan2(dx, dz), b.g.rotation.y) * Math.min(1, dt * 2);
      if (b.flash > 0) {
        b.flash -= dt;
        b.g.scale.setScalar(1 + Math.max(0, b.flash) * 0.6);
      }
      if (d < 5.5) {
        this.hurt("🎈 Bonk! You hit a balloon!");
        this.damageBalloon(b, 6);
        continue;
      }
      if (d > 150) continue;
      b.cd -= dt;
      if (b.cd <= 0) {
        b.cd = 1.4 + Math.random();
        this.enemyShoot(b.g.localToWorld(new THREE.Vector3(0, 0.6, 1.8)), 62, 0.04);
      }
    }
  }

  /** Goblins aim where you are going to be! */
  private enemyShoot(from: THREE.Vector3, speed: number, spread: number) {
    const vel = this.forward().multiplyScalar(this.speed);
    const t = from.distanceTo(this.pos) / speed;
    const aim = this.pos.clone().addScaledVector(vel, t * 0.85).sub(from).normalize();
    aim.x += (Math.random() - 0.5) * spread;
    aim.y += (Math.random() - 0.5) * spread;
    aim.z += (Math.random() - 0.5) * spread;
    const o = new THREE.Mesh(this.ballGeo, this.ballMat);
    o.position.copy(from);
    this.scene.add(o);
    this.shots.push({ o, vel: aim.normalize().multiplyScalar(speed), life: 4 });
    this.burst(from, 0xffc080, 5, 4, 0.6);
    if (from.distanceTo(this.pos) < 120) this.beep(120, 60, 0.12, "square", 0.04);
  }

  /** Put up every goblin balloon that hasn't been popped yet. */
  private spawnBalloons() {
    const br = rng(5);
    const colors = [0xe8503a, 0x8a4ae8, 0xe8a030, 0x3aa8a0, 0xd84a8a];
    for (let id = 0; id < BALLOONS; id++) {
      const a = br() * Math.PI * 2, d = 110 + br() * 360, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const y = Math.max(terrainH(x, z), 0) + 40 + br() * 45, cd = 2 + br() * 2, ph = br() * 6;
      if (this.save.popped.includes(id)) continue;
      const color = colors[id % colors.length];
      const g = bake(buildBalloon(color));
      g.position.set(x, y, z);
      this.scene.add(g);
      this.balloons.push({ id, g, anchor: new THREE.Vector3(x, y, z), hp: 6, cd, phase: ph, color, flash: 0 });
    }
  }

  private damageBalloon(b: Balloon, dmg: number) {
    b.hp -= dmg;
    b.flash = 0.25;
    this.beep(500, 300, 0.08);
    if (b.hp > 0) return;
    this.scene.remove(b.g);
    this.balloons.splice(this.balloons.indexOf(b), 1);
    this.save.popped.push(b.id);
    const top = b.g.position.clone().add(new THREE.Vector3(0, 5, 0));
    this.burst(top, b.color, 40, 22, 2);
    this.burst(b.g.position, 0xffffff, 16, 10, 1.5);
    this.beep(900, 200, 0.25);
    for (let i = 0; i < 4; i++) this.dropLoose(b.g.position, false);
    if (Math.random() < 0.12) this.dropLoose(b.g.position, true);
    const n = this.save.popped.length;
    if (this.balloons.length === 0) this.toast(`🎉 You popped all ${BALLOONS} balloons! Pause and go back to flying to get ${BALLOONS} new ones!`);
    else if (n >= BALLOON_EGG && !this.save.eggs.includes("goblins")) this.addEgg("goblins");
    else if (n < BALLOON_EGG) this.toast(`🎈 POP! ${n}/${BALLOON_EGG} balloons. Pop ${BALLOON_EGG} to win back the Goblin Hoard egg!`);
  }

  private updateGliders(dt: number) {
    const far = Math.hypot(this.pos.x, this.pos.z) > 60;
    const max = Math.min(3, 1 + Math.floor(this.save.eggs.length / 3));
    this.gliderT -= dt;
    if (far && this.gliderT <= 0 && this.gliders.length < max) {
      this.gliderT = Math.max(10, 18 - this.save.eggs.length);
      this.spawnGlider();
    }
    for (let i = this.gliders.length - 1; i >= 0; i--) {
      const gl = this.gliders[i], p = gl.g.position;
      // Gliders fly out IN FRONT of you and hover there, staring at you...
      // ...then every few seconds one dives straight at your face!
      const fwd = this.forward(), right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
      const myVel = fwd.clone().multiplyScalar(this.speed);
      const angry = this.boss && this.boss.hp <= BOSS_HP / 2 ? 6 : 0;
      // Only count down to a dive once it's hovering in front of you.
      if (gl.diving || p.distanceTo(this.pos) < 18) gl.t -= dt;
      if (!gl.diving) {
        // Right in front of your face, a little to the side so you can still see where you're going.
        const spot = this.pos.clone().addScaledVector(fwd, 10).addScaledVector(right, gl.slot * 4).add(new THREE.Vector3(0, 1.5 + Math.abs(gl.slot) * 1.5, 0));
        const want = myVel.clone().add(spot.sub(p).multiplyScalar(4));
        if (want.length() > this.speed + 70) want.setLength(this.speed + 70);
        gl.vel.lerp(want, Math.min(1, dt * 6));
        if (gl.t <= 0 && p.clone().sub(this.pos).dot(fwd) > 6) {
          gl.diving = true;
          gl.t = 2.5;
        }
      } else {
        const face = this.pos.clone().addScaledVector(fwd, 1.8).add(new THREE.Vector3(0, 0.9, 0));
        gl.vel.lerp(face.sub(p).normalize().multiplyScalar(this.speed + 30 + angry), Math.min(1, dt * 4));
        // Missed and flew past you? Go back out in front and try again.
        if (gl.t <= 0 || p.clone().sub(this.pos).dot(fwd) < -3) {
          gl.diving = false;
          gl.t = 2.5 + Math.random() * 2.5;
        }
      }
      p.addScaledVector(gl.vel, dt);
      p.y = Math.max(p.y, Math.max(terrainH(p.x, p.z), 0) + 3);
      // Hovering in front: look at you. Diving: look where it's going.
      gl.g.lookAt(gl.diving ? p.clone().add(gl.vel) : this.pos);
      gl.g.visible = p.distanceTo(this.camera.position) > 6;
      const d = p.distanceTo(this.pos);
      if (d < 3.8) {
        this.hurt("🪁 SMACK! A goblin glider hit you right in the face!");
        this.killGlider(i, false);
      } else if (d > 420) {
        this.scene.remove(gl.g);
        this.gliders.splice(i, 1);
      }
    }
  }

  private spawnGlider() {
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    // They show up ahead of you, so they can come straight at your face.
    const p = this.pos.clone().addScaledVector(this.forward(), 150).addScaledVector(side, (Math.random() - 0.5) * 120);
    p.y = Math.max(p.y + 15, Math.max(terrainH(p.x, p.z), 0) + 10);
    const g = bake(buildGlider());
    g.scale.setScalar(1.6);
    g.position.copy(p);
    this.scene.add(g);
    this.gliders.push({ g, vel: this.pos.clone().sub(p).normalize().multiplyScalar(30), diving: false, t: 2 + Math.random() * 2, slot: Math.random() * 2 - 1 });
    if (this.gliders.length === 1) this.toast("🪁 A goblin glider is flying in front of you! Spray it before it dives at your face!");
  }

  private killGlider(i: number, drop: boolean) {
    const gl = this.gliders[i];
    this.scene.remove(gl.g);
    this.gliders.splice(i, 1);
    this.burst(gl.g.position, 0xb84a3a, 24, 14, 1.4);
    this.beep(700, 200, 0.15);
    if (drop) for (let k = 0; k < 2; k++) this.dropLoose(gl.g.position, false);
  }

  // --- The boss -------------------------------------------------------------------------------

  private bossReady() {
    return !this.save.boss && this.save.eggs.length >= BOSS_EGGS;
  }

  private spawnBoss() {
    const rig = buildZeppelin();
    const mat = (rig.hull.material as THREE.MeshToonMaterial).clone();
    rig.hull.material = mat;
    rig.root.position.copy(BOSS_CENTER);
    this.scene.add(rig.root);
    this.boss = { rig, hp: BOSS_HP, a: 0, cd: 3, spawnT: 8, flash: 0, mat };
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    const angry = b.hp <= BOSS_HP / 2;
    b.a += dt * (angry ? 0.13 : 0.08);
    const R = 75, root = b.rig.root;
    root.position.set(BOSS_CENTER.x + Math.cos(b.a) * R, BOSS_CENTER.y + Math.sin(this.now * 0.5) * 4, BOSS_CENTER.z + Math.sin(b.a) * R);
    root.rotation.y = Math.atan2(-Math.sin(b.a), Math.cos(b.a));
    root.rotation.z = Math.sin(this.now * 0.7) * 0.04;
    for (const p of b.rig.props) p.rotation.z += dt * 14;
    if (b.flash > 0) b.flash -= dt;
    b.mat.emissive.setHex(b.flash > 0 ? 0xff4020 : angry ? 0x401010 : 0x000000);
    const d = root.position.distanceTo(this.pos);
    // Bumping into the zeppelin hurts.
    const local = root.worldToLocal(this.pos.clone());
    if ((local.x / 9) ** 2 + (local.y / 9) ** 2 + (local.z / 23) ** 2 < 1 || (Math.abs(local.x) < 3.5 && Math.abs(local.y + 9.2) < 2.5 && Math.abs(local.z - 2) < 7)) {
      this.hurt("⚡ You bumped the Thunder Zeppelin!");
      this.pos.add(this.pos.clone().sub(root.position).normalize().multiplyScalar(8));
    }
    if (d > 240) return;
    b.cd -= dt;
    if (b.cd <= 0) {
      b.cd = angry ? 1.4 : 2.2;
      const n = angry ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const z = [-2, 2, 6][i % 3], s = i % 2 ? 1 : -1;
        this.enemyShoot(root.localToWorld(new THREE.Vector3(s * 4, -9.5, z)), angry ? 75 : 66, angry ? 0.12 : 0.07);
      }
    }
    if (angry) {
      b.spawnT -= dt;
      if (b.spawnT <= 0 && this.gliders.length < 3) {
        b.spawnT = 12;
        this.spawnGlider();
      }
    }
  }

  private hitBoss(dmg: number) {
    const b = this.boss!;
    const wasAngry = b.hp <= BOSS_HP / 2;
    b.hp -= dmg;
    b.flash = 0.12;
    this.beep(300, 200, 0.08, "square", 0.05);
    if (!wasAngry && b.hp <= BOSS_HP / 2) this.toast("😡 Captain Grumbolt is ANGRY! More cannons and gliders!");
    if (b.hp > 0) return;
    const p = b.rig.root.position.clone();
    this.scene.remove(b.rig.root);
    this.boss = undefined;
    this.save.boss = true;
    for (let i = 0; i < 6; i++) this.burst(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 40)), i % 2 ? 0xffa030 : 0x8a6ae8, 40, 30, 3);
    for (let i = 0; i < 40; i++) this.dropLoose(p, false);
    for (let i = 0; i < 3; i++) this.dropLoose(p, true);
    this.beep(200, 50, 1.2, "sawtooth", 0.08);
    this.addEgg("boss");
  }

  // --- Shots ----------------------------------------------------------------------------------

  /** Goblin cannonballs. */
  private updateShots(dt: number) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], p = s.o.position, from = p.clone();
      s.life -= dt;
      s.vel.y -= 3 * dt;
      p.addScaledVector(s.vel, dt);
      let hit = s.life <= 0;
      if (!hit && p.y < Math.max(terrainH(p.x, p.z), 0)) {
        hit = true;
        this.burst(p, 0x888888, 10, 8, 1.2);
      }
      if (!hit && segDist(from, p, this.pos) < 2.4) {
        hit = true;
        this.burst(p, 0x555555, 14, 8, 1.4);
        this.hurt("💣 Ouch! A cannonball!");
      }
      if (hit) {
        this.scene.remove(s.o);
        this.shots.splice(i, 1);
      }
    }
    // The aim mark turns into a red target when something is inside your spray.
    if (this.hitT > 0) this.hitT -= dt;
    else {
      const head = this.rig.head.localToWorld(new THREE.Vector3(0, -0.1, 1.0)), dir = this.forward(), sp = this.sprayFor(this.kind());
      const locked = this.balloons.some((b) => this.inSpray(head, dir, sp, b.g.position.clone().add(new THREE.Vector3(0, 5, 0)), 3.5)) || this.gliders.some((g) => this.inSpray(head, dir, sp, g.g.position, 2));
      this.ui.aim.textContent = locked ? "🎯" : "⊹";
      this.ui.aim.style.opacity = locked ? "0.95" : "0.6";
    }
  }

  private hitT = 0;
  private hitMark() {
    this.hitT = 0.15;
    this.ui.aim.textContent = "💥";
    this.ui.aim.style.opacity = "1";
  }

  // --- Gems, hearts and eggs --------------------------------------------------------------------

  private dropLoose(at: THREE.Vector3, heart: boolean) {
    const o = heart ? new THREE.Mesh(this.heartGeo, toon(0xff4a6a, { emissive: 0xff2040, emissiveIntensity: 0.4 })) : this.coinModel.clone();
    o.position.copy(at);
    this.scene.add(o);
    const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.6 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(10 + Math.random() * 10);
    this.loose.push({ o, vel: v, life: 30, heart });
  }

  private updatePickups(dt: number) {
    const mag = this.magnet();
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.m.rotation.y += dt * 3;
      const d = g.m.position.distanceTo(this.pos);
      if (d < mag) g.m.position.lerp(this.pos, Math.min(1, dt * 6));
      else g.m.position.y = g.base.y + Math.sin(this.now * 2 + g.id) * 0.4;
      if (d < 3) {
        this.scene.remove(g.m);
        this.gems.splice(i, 1);
        this.save.taken.push(g.id);
        this.gotGem(g.m.position);
      }
    }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i];
      l.life -= dt;
      l.vel.multiplyScalar(Math.max(0, 1 - dt * 1.5));
      const d = l.o.position.distanceTo(this.pos);
      if (d < mag + 6) l.o.position.lerp(this.pos, Math.min(1, dt * 5));
      else l.o.position.addScaledVector(l.vel, dt);
      l.o.rotation.y += dt * 3;
      if (d < 3 || l.life <= 0) {
        this.scene.remove(l.o);
        this.loose.splice(i, 1);
        if (d >= 3) continue;
        if (l.heart) {
          this.hearts = Math.min(this.maxHearts(), this.hearts + 1);
          this.beep(660, 990, 0.2);
          this.burst(this.pos, 0xff6a8a, 12, 6, 1);
        } else this.gotGem(l.o.position);
      }
    }
    for (const isle of this.isles) {
      if (!isle.eggObj) continue;
      isle.eggObj.rotation.y += dt;
      const halo = isle.eggObj.getObjectByName("halo")!;
      halo.scale.setScalar(1 + Math.sin(this.now * 3) * 0.12);
      if (isle.eggObj.position.distanceTo(this.pos) < 4.5) {
        this.scene.remove(isle.eggObj);
        isle.eggObj = undefined;
        this.addEgg(isle.egg!);
      }
    }
  }

  private gotGem(at: THREE.Vector3) {
    this.save.gems++;
    this.spark(at, new THREE.Vector3(0, 4, 0), 0xffe060, 3, 0.4);
    this.beep(1400, 2100, 0.07, "square", 0.025);
  }

  private addEgg(id: string) {
    if (this.save.eggs.includes(id)) return;
    this.save.eggs.push(id);
    this.addBaby();
    const n = this.save.eggs.length;
    this.burst(this.pos, 0xffe070, 50, 18, 2);
    this.fanfare();
    this.toast(`🥚 You rescued a dragon egg: ${EGG_NAMES[id]}! (${n}/${EGGS_TOTAL}) It hatched in your nest!`, 5000);
    if (this.bossReady() && !this.boss) {
      this.spawnBoss();
      setTimeout(() => this.toast("⚡ Captain Grumbolt's THUNDER ZEPPELIN has appeared in the north! Check your map!", 6000), 5200);
    }
    if (n >= EGGS_TOTAL && !this.save.won) {
      this.save.won = true;
      setTimeout(() => this.showWin(), 1500);
    }
    this.writeSave();
  }

  private updateBabies(dt: number) {
    const home = this.nest.position;
    this.babies.forEach((b, i) => {
      if (this.save.won) {
        // After you win, the babies fly with you!
        const row = Math.floor(i / 2) + 1, side = i % 2 ? 1 : -1;
        const fwd = this.forward(), right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
        const want = this.pos.clone().addScaledVector(fwd, -4 * row).addScaledVector(right, side * 3 * row).add(new THREE.Vector3(0, Math.sin(this.now * 3 + i) * 0.5, 0));
        b.position.lerp(want, Math.min(1, dt * 4));
        b.visible = b.position.distanceTo(this.camera.position) > 4;
        b.rotation.set(-this.pitch, this.yaw, this.roll);
        b.rotation.order = "YXZ";
      } else {
        const a = (i / EGGS_TOTAL) * Math.PI * 2;
        b.position.set(home.x + Math.cos(a) * 3.5, home.y + 1.6 + Math.abs(Math.sin(this.now * 2.5 + i)) * 0.4, home.z + Math.sin(a) * 3.5);
        b.rotation.set(0, -a - Math.PI / 2 + Math.sin(this.now + i) * 0.4, 0);
      }
    });
  }

  // --- Ring races -----------------------------------------------------------------------------

  private showRings() {
    this.courses.forEach((c, ci) => {
      const done = this.save.eggs.includes(c.egg);
      c.rings.forEach((r, k) => {
        const mat = r.material as THREE.MeshToonMaterial;
        if (this.race && this.race.c === ci) {
          r.visible = k >= this.race.next;
          mat.color.setHex(k === this.race.next ? 0xffe040 : 0xfff4c0);
          mat.emissive.setHex(k === this.race.next ? 0xffa020 : 0x000000);
          mat.emissiveIntensity = k === this.race.next ? 0.7 : 0;
        } else {
          r.visible = k === 0 && !this.race;
          mat.color.setHex(done ? 0xb8e8ff : 0x7aff6a);
          mat.emissive.setHex(done ? 0x2060a0 : 0x20a020);
          mat.emissiveIntensity = 0.5;
        }
      });
    });
  }

  private updateRace(dt: number) {
    if (!this.race) {
      this.courses.forEach((c, ci) => {
        if (c.pts[0].distanceTo(this.pos) < 6.5) {
          this.race = { c: ci, next: 1, t: c.time };
          this.toast(`🏁 ${c.name}! Fly through all ${c.pts.length} rings before time runs out!`);
          this.chime(0);
          this.showRings();
        }
      });
      return;
    }
    const c = this.courses[this.race.c];
    this.race.t -= dt;
    const r = c.rings[this.race.next];
    r.scale.setScalar(1 + Math.sin(this.now * 6) * 0.06);
    if (c.pts[this.race.next].distanceTo(this.pos) < 6.8) {
      r.scale.setScalar(1);
      this.burst(c.pts[this.race.next], 0xffe040, 18, 12, 1.4);
      this.chime(this.race.next);
      this.race.next++;
      if (this.race.next >= c.pts.length) this.endRace(true);
      else this.showRings();
    } else if (this.race.t <= 0) this.endRace(false);
  }

  private endRace(won: boolean) {
    const c = this.courses[this.race!.c];
    c.rings.forEach((r) => r.scale.setScalar(1));
    this.race = undefined;
    if (won) {
      if (!this.save.eggs.includes(c.egg)) this.addEgg(c.egg);
      else {
        this.save.gems += 15;
        this.toast("🏁 You beat it again! +15 coins");
        this.fanfare();
      }
    } else this.toast("⏰ Too slow! Fly back to the green start ring to try again.");
    this.showRings();
  }

  // --- Sparkles -------------------------------------------------------------------------------

  private spark(at: THREE.Vector3, vel: THREE.Vector3, color: number, size: number, life: number, grow = false) {
    const s = this.sparks[this.sparkIdx];
    this.sparkIdx = (this.sparkIdx + 1) % this.sparks.length;
    s.s.position.copy(at);
    s.vel.copy(vel);
    s.life = s.max = life;
    s.size = size;
    s.grow = grow;
    (s.s.material as THREE.SpriteMaterial).color.setHex(color);
    s.s.visible = true;
  }

  private burst(at: THREE.Vector3, color: number, n: number, speed: number, size: number) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      this.spark(at, v, color, size * (0.6 + Math.random() * 0.8), 0.5 + Math.random() * 0.5);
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
      s.s.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(Math.max(0, 1 - dt * 2.5));
      const t = s.life / s.max;
      s.s.scale.setScalar(s.size * (s.grow ? 1 + (1 - t) * 2.2 : 0.4 + t * 0.6));
      (s.s.material as THREE.SpriteMaterial).opacity = t;
    }
  }

  // --- Sounds ---------------------------------------------------------------------------------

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
  private chime(k: number) {
    this.beep(523 * 2 ** (k / 12), 523 * 2 ** (k / 12) * 1.5, 0.25, "sine", 0.08);
  }
  private fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, f, 0.25, "triangle", 0.08), i * 120));
  }

  // --- Controls -------------------------------------------------------------------------------

  private bindInput() {
    const cv = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      if (this.chatOpen) {
        if (document.activeElement !== this.ui.chat.querySelector("input")) (this.ui.chat.querySelector("input") as HTMLInputElement).focus();
        return;
      }
      if (["Enter", "NumpadEnter", "KeyC", "Slash"].includes(e.code) && this.playing && !this.paused) {
        e.preventDefault();
        this.openChat();
        return;
      }
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      const num = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].indexOf(e.code);
      if (num >= 0 && this.playing && !this.paused) this.transform(num);
      if (e.code === "KeyG" && this.playing && !this.paused) this.setTeam(this.save.team === "together" ? "split" : "together");
      if (e.code === "KeyR" && this.playing && !this.paused) this.setTeam("together");
      if ((e.code === "KeyQ" || e.code === "KeyE") && this.playing && !this.paused) this.flip(e.code === "KeyQ" ? 1 : -1);
      if (e.code === "KeyT" && this.playing && !this.paused) this.setTeam("split");
      if ((e.code === "KeyP" || e.code === "Escape") && this.playing && !this.ui.win.style.display.includes("flex")) this.setPaused(!this.paused);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouseFire = false;
      this.freeLook = false;
    });
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("mousedown", (e) => {
      if (!this.playing || this.paused) return;
      if (e.button === 2) this.freeLook = true;
      else if (document.pointerLockElement !== cv) cv.requestPointerLock?.();
      else if (e.button === 0) this.mouseFire = true;
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 2) this.freeLook = false;
      else this.mouseFire = false;
    });
    cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.camDist = clamp(this.camDist * Math.exp(clamp(e.deltaY, -100, 100) * 0.0015), 7, 40);
    }, { passive: false });
    document.addEventListener("mousemove", (e) => {
      if (this.paused || !this.playing) return;
      if (this.freeLook) {
        this.lookYaw -= e.movementX * 0.006;
        this.lookPitch = clamp(this.lookPitch + e.movementY * 0.004, -0.7, 1.1);
        return;
      }
      if (document.pointerLockElement !== cv) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = clamp(this.pitch - e.movementY * 0.0018, -1.15, 1.15);
      this.mouseTurn = clamp(this.mouseTurn - e.movementX * 0.05, -1.5, 1.5);
      this.mouseIdle = 0;
    });
    let wasLocked = false;
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === cv;
      if (wasLocked && !locked && this.playing && !this.paused && !this.chatUnlock) this.setPaused(true);
      if (locked) this.chatUnlock = false;
      wasLocked = locked;
    });
  }

  private setPaused(p: boolean) {
    if (this.chatOpen) this.closeChat();
    this.paused = p;
    this.ui.pause.style.display = p ? "flex" : "none";
    this.keys.clear();
    this.mouseFire = false;
    if (!p && this.playing && this.balloons.length === 0) {
      // All balloons popped: a whole new batch floats back up.
      this.save.popped = [];
      this.spawnBalloons();
      this.writeSave();
      this.toast(`🎈 ${BALLOONS} new goblin balloons are in the sky!`);
    }
    if (p) {
      this.writeSave();
      this.renderPause();
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  // --- Screens --------------------------------------------------------------------------------

  private el(tag: string, css: Partial<CSSStyleDeclaration>, html = "", parent: HTMLElement = document.body) {
    const d = document.createElement(tag);
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", userSelect: "none" }, css);
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }

  private button(parent: HTMLElement, html: string, on: () => void, color = "#e8503a", disabled = false) {
    const b = this.el("button", {
      padding: "10px 18px", borderRadius: "14px", border: "3px solid #fff", background: disabled ? "#6a6a7a" : color, cursor: disabled ? "default" : "pointer",
      fontWeight: "900", fontSize: "18px", boxShadow: "0 4px 10px rgba(0,0,0,0.25)", opacity: disabled ? "0.7" : "1",
    }, html, parent);
    if (!disabled) b.addEventListener("click", on);
    return b;
  }

  private buildUi() {
    const panel = { position: "fixed", padding: "8px 12px", borderRadius: "14px", background: "rgba(20,30,60,0.55)", fontWeight: "900", fontSize: "20px", textShadow: "0 2px 3px rgba(0,0,0,0.5)", pointerEvents: "none" } as Partial<CSSStyleDeclaration>;
    this.ui.stats = this.el("div", { ...panel, top: "12px", left: "12px", lineHeight: "1.5", display: "none" });
    this.ui.goal = this.el("div", { ...panel, top: "12px", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "18px", display: "none" });
    this.ui.race = this.el("div", { ...panel, top: "70px", left: "50%", transform: "translateX(-50%)", fontSize: "26px", background: "rgba(200,140,0,0.7)", display: "none" });
    this.ui.boss = this.el("div", { ...panel, bottom: "70px", left: "50%", transform: "translateX(-50%)", width: "min(520px, 80vw)", textAlign: "center", display: "none" });
    this.ui.stam = this.el("div", { position: "fixed", bottom: "22px", left: "50%", transform: "translateX(-50%)", width: "260px", height: "14px", borderRadius: "8px", background: "rgba(0,0,0,0.4)", border: "2px solid #fff", overflow: "hidden", display: "none", pointerEvents: "none" });
    this.el("div", { width: "100%", height: "100%", background: "linear-gradient(90deg,#6ad0ff,#b0f0ff)" }, "", this.ui.stam).id = "stam-fill";
    this.ui.toast = this.el("div", { ...panel, top: "36%", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "22px", maxWidth: "80vw", opacity: "0", transition: "opacity 0.3s", background: "rgba(20,30,60,0.75)" });
    this.ui.flash = this.el("div", { position: "fixed", inset: "0", background: "rgba(255,40,40,0.35)", opacity: "0", transition: "opacity 0.4s", pointerEvents: "none" });
    this.ui.aim = this.el("div", { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%,-50%)", fontSize: "34px", opacity: "0.6", display: "none", pointerEvents: "none", textShadow: "0 0 4px #000" }, "⊹");
    // The chat box for talking to your dragons.
    this.ui.chat = this.el("form", { position: "fixed", left: "50%", top: "22%", transform: "translateX(-50%)", display: "none", flexDirection: "column", gap: "10px", alignItems: "center", padding: "16px 20px", borderRadius: "20px", background: "rgba(40,30,90,0.95)", border: "4px solid #ffe040", zIndex: "50", boxShadow: "0 10px 30px rgba(0,0,0,0.5)", userSelect: "auto" });
    this.el("div", { fontWeight: "900", fontSize: "24px" }, "💬 Talk to your dragons!", this.ui.chat);
    const line = this.el("div", { display: "flex", gap: "8px", alignItems: "center", userSelect: "auto" }, "", this.ui.chat);
    const input = document.createElement("input");
    Object.assign(input.style, { width: "min(420px, 64vw)", fontSize: "22px", padding: "10px 14px", borderRadius: "12px", border: "none", outline: "none", color: "#222", background: "#fff", userSelect: "auto" });
    input.placeholder = "try: come back · split up · hi · do a trick";
    input.maxLength = 60;
    input.autocomplete = "off";
    line.appendChild(input);
    const send = this.el("button", { padding: "10px 16px", borderRadius: "12px", border: "3px solid #fff", background: "#3a9a6a", fontWeight: "900", fontSize: "20px", cursor: "pointer" }, "📨 Send", line);
    (send as HTMLButtonElement).type = "submit";
    this.el("div", { fontSize: "15px", opacity: "0.85" }, "Press Enter or click Send · Esc to close<br>✈️ Keep flying while you type: <b>⬅️ ➡️</b> turn · <b>⬆️ ⬇️</b> up and down", this.ui.chat);
    const submit = () => {
      const msg = input.value.trim();
      const relock = this.chatUnlock;
      this.closeChat();
      if (msg) this.talk(msg);
      if (relock) this.renderer.domElement.requestPointerLock?.();
    };
    this.ui.chat.addEventListener("submit", (e) => {
      e.preventDefault();
      submit();
    });
    // Arrow keys keep flying while you type: left/right to turn, up/down to climb and dive.
    const arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (arrows.includes(e.code)) {
        e.preventDefault();
        this.keys.add(e.code);
      }
      if (e.key === "Escape") this.closeChat();
    });
    input.addEventListener("keyup", (e) => {
      e.stopPropagation();
      if (arrows.includes(e.code)) this.keys.delete(e.code);
    });

    // What you and your dragons said, so you can read it.
    this.ui.log = this.el("div", { position: "fixed", left: "50%", bottom: "48px", transform: "translateX(-50%)", display: "flex", flexDirection: "column", gap: "4px", alignItems: "center", pointerEvents: "none", zIndex: "4" });

    // Always-on-screen buttons to talk to your dragon team.
    this.ui.team = this.el("div", { position: "fixed", left: "12px", bottom: "12px", display: "none", flexDirection: "column", gap: "6px", padding: "8px", borderRadius: "14px", background: "rgba(20,30,60,0.55)" });
    this.renderTeam();
    const map = document.createElement("canvas");
    map.width = map.height = 180;
    Object.assign(map.style, { position: "fixed", top: "12px", right: "12px", width: "180px", height: "180px", borderRadius: "50%", border: "4px solid #fff", boxShadow: "0 4px 12px rgba(0,0,0,0.35)", display: "none", pointerEvents: "none" });
    document.body.appendChild(map);
    this.ui.map = map;
    this.mapCtx = map.getContext("2d")!;
    this.mapBase = document.createElement("canvas");
    this.mapBase.width = this.mapBase.height = 180;
    const mc = this.mapBase.getContext("2d")!;
    const img = mc.createImageData(180, 180);
    for (let y = 0; y < 180; y++) for (let x = 0; x < 180; x++) {
      const wx = (x / 180 - 0.5) * 1200, wz = (y / 180 - 0.5) * 1200, h = terrainH(wx, wz), i = (y * 180 + x) * 4;
      const c = h < 0 ? [58, 150, 216] : h < 2.5 ? [232, 212, 154] : h < 40 ? [108, 188, 72] : h < 75 ? [79, 154, 68] : h < 110 ? [154, 148, 136] : [244, 248, 255];
      img.data.set([c[0], c[1], c[2], 255], i);
    }
    mc.putImageData(img, 0, 0);

    this.ui.title = this.el("div", { position: "fixed", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "linear-gradient(rgba(20,40,90,0.35), rgba(20,40,90,0.6))", textAlign: "center" });
    this.renderTitle();

    this.ui.pause = this.el("div", { position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "center", background: "rgba(10,20,40,0.55)" });
    this.ui.win = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "rgba(255,200,80,0.35)", textAlign: "center" });
  }

  /** The Dragon Sky title screen. */
  private renderTitle() {
    const t = this.ui.title;
    t.innerHTML = "";
    this.el("div", { fontSize: "72px", fontWeight: "900", textShadow: "0 4px 10px rgba(0,0,0,0.5)" }, "🐉 Dragon Sky", t);
    const n = this.save.eggs.length;
    this.el("div", { fontSize: "21px", maxWidth: "640px", textShadow: "0 2px 4px rgba(0,0,0,0.6)" }, n || this.save.gems
      ? `Welcome back! You have rescued <b>${n}/${EGGS_TOTAL}</b> eggs and have <b>${this.save.gems}</b> 🪙 coins`
      : "The goblins stole <b>8 dragon eggs</b>! Fly over mountains, pop goblin balloons, win ring races, find eggs on sky islands and beat the Thunder Zeppelin.<br><b>Warning: this is the hardest game yet!</b>", t);
    this.el("div", { fontSize: "16px", lineHeight: "1.7", background: "rgba(0,0,0,0.3)", padding: "10px 18px", borderRadius: "14px" },
      "🖱️ <b>Mouse</b> steers (click to grab it) · <b>Right mouse</b> look around · <b>Wheel</b> zoom · <b>W/S</b> up/down · <b>A/D</b> turn<br>🔥 <b>Space</b>, <b>Click</b> or <b>F</b> spray fire · 💨 <b>Shift</b> boost · 🤸 <b>Q</b> backflip · <b>E</b> front flip (dodges attacks!)<br>🐉 <b>1</b> Fire · <b>2</b> Ice · <b>3</b> Lightning · <b>4</b> Water · <b>5</b> Grass · 📣 <b>R</b> call your team · <b>T</b> split up · 💬 <b>C</b> or <b>Enter</b> talk · ⏸️ <b>Esc</b> or <b>P</b> pause", t);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", t);
    this.button(row, n || this.save.gems ? "▶️ Continue" : "▶️ Play!", () => this.start(), "#e8503a").style.fontSize = "28px";
    this.button(row, "🛒 Shop &amp; Upgrade Dragons", () => this.openShop(), "#c8783a").style.fontSize = "22px";
    this.button(row, "🏠 All games", () => (location.search = ""), "#4a7ae8");
    this.el("div", { fontSize: "14px", opacity: "0.8", marginTop: "6px" }, `🔖 ${VERSION}`, t);
  }

  /** Leave the sky and go back to the Dragon Sky title screen. */
  private goTitle() {
    this.writeSave();
    this.paused = false;
    this.playing = false;
    this.ui.pause.style.display = "none";
    for (const k of ["stats", "goal", "stam", "map", "aim", "race", "boss", "team"]) this.ui[k].style.display = "none";
    if (document.pointerLockElement) document.exitPointerLock();
    this.renderTitle();
    this.ui.title.style.display = "flex";
  }

  private openShop() {
    this.ui.title.style.display = "none";
    this.ui.pause.style.display = "flex";
    this.renderPause(true);
  }

  private start() {
    this.playing = true;
    this.ui.title.style.display = "none";
    for (const k of ["stats", "goal", "stam", "map", "aim"]) this.ui[k].style.display = "block";
    this.ui.team.style.display = "flex";
    this.renderer.domElement.requestPointerLock?.();
    this.beep(400, 800, 0.2);
    this.toast(this.save.eggs.length ? "🐉 Welcome back! Let's find more eggs!" : "🐉 Follow the 🎯 arrow at the top to find your first egg!", 4500);
  }

  private shopFromTitle = false;
  private renderPause(fromTitle = this.shopFromTitle) {
    this.shopFromTitle = fromTitle;
    const p = this.ui.pause;
    p.innerHTML = "";
    const box = this.el("div", { width: "min(760px, 94vw)", maxHeight: "90vh", overflowY: "auto", padding: "20px", borderRadius: "22px", background: "rgba(30,40,80,0.95)", display: "flex", flexDirection: "column", gap: "12px" }, "", p);
    this.el("div", { fontSize: "34px", fontWeight: "900", textAlign: "center" }, `${fromTitle ? "🛒 Shop" : "⏸️ Paused"} · 🪙 ${this.save.gems} · ✨🥚 ${this.save.upEggs ?? 0} golden · 🥚 ${this.save.eggs.length}/${EGGS_TOTAL}`, box);
    const top = this.el("div", { display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }, "", box);
    const saveBtn = this.button(top, "💾 Save", () => {
      this.writeSave();
      saveBtn.innerHTML = "✅ Saved!";
      this.beep(600, 900, 0.15);
      setTimeout(() => (saveBtn.innerHTML = "💾 Save"), 1500);
    }, "#2a8a8a");
    if (fromTitle) {
      this.button(top, "⬅️ Back", () => {
        this.ui.pause.style.display = "none";
        this.shopFromTitle = false;
        this.writeSave();
        this.renderTitle();
        this.ui.title.style.display = "flex";
      }, "#3a9a6a");
      this.button(top, "▶️ Play!", () => {
        this.ui.pause.style.display = "none";
        this.shopFromTitle = false;
        this.start();
      }, "#e8503a");
    } else {
      this.button(top, "▶️ Keep flying", () => {
        this.setPaused(false);
        this.renderer.domElement.requestPointerLock?.();
      }, "#3a9a6a");
      this.button(top, "🏠 Title screen", () => this.goTitle(), "#c86ae8");
      this.button(top, "🚪 All games", () => {
        this.writeSave();
        location.search = "";
      }, "#4a7ae8");
    }

    if (!fromTitle) {
      this.el("div", { fontSize: "24px", fontWeight: "900" }, "📣 Talk to your dragon team <small style=\"font-size:15px\">(or press R to call them back, T to split up)</small>", box);
      const talk = this.el("div", { display: "flex", gap: "10px", flexWrap: "wrap" }, "", box);
      const sb = this.button(talk, "🗺️ Split up and hunt goblins!", () => {
        this.setTeam("split");
        this.renderPause();
      }, "#3a8a5a");
      const tb = this.button(talk, "🤝 Regather with me!", () => {
        this.setTeam("together");
        this.renderPause();
      }, "#5a6ad8");
      (this.save.team === "together" ? tb : sb).style.outline = "4px solid #ffe040";
    }
    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🐉 Your Dragons <small style=\"font-size:15px\">(all free! press 1-5 while flying · level up with coins, the price doubles each time)</small>", box);
    const kinds = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "10px" }, "", box);
    DRAGON_KINDS.forEach((k, i) => {
      const card = this.el("div", { display: "flex", flexDirection: "column", gap: "6px", padding: "10px", borderRadius: "14px", background: `#${k.colors.body.toString(16).padStart(6, "0")}`, border: this.save.kind === i ? "4px solid #ffe040" : "3px solid rgba(255,255,255,0.5)" }, "", kinds);
      const l = this.dlv(k), sp = this.sprayFor(k);
      this.el("div", { fontWeight: "900", fontSize: "17px", textShadow: "0 1px 3px rgba(0,0,0,0.6)" }, `${i + 1}. ${k.emoji} ${k.name}<br><span style="font-size:14px">Level ${l + 1}/10 ${"⭐".repeat(Math.ceil((l + 1) / 2))}</span><br><small style="font-weight:700">${k.what}<br>💥 Damage ${this.kindDmg(k)} · 📏 Reach ${Math.round(sp.range)} m</small>`, card);
      if (this.save.kind === i) this.el("div", { fontWeight: "900", fontSize: "14px" }, "✅ You are this dragon", card);
      else this.button(card, "🐉 Fly as this dragon", () => {
        this.transform(i);
        this.renderPause();
      }, "#3a6a9a").style.fontSize = "14px";
      const cost = DRAGON_LV_COSTS[l];
      if (cost === undefined) this.el("div", { fontWeight: "900", fontSize: "14px" }, "🌟 MAX LEVEL!", card);
      else this.button(card, `⬆️ Level up · 🪙 ${cost}`, () => {
        this.save.gems -= cost;
        this.save.dlv = { ...this.save.dlv, [k.key]: l + 1 };
        this.fanfare();
        this.writeSave();
        this.renderPause();
      }, "#e8a020", this.save.gems < cost).style.fontSize = "15px";
      const eggUsed = (this.save.eggUsed ?? []).includes(k.key);
      if (cost !== undefined && eggUsed) this.el("div", { fontSize: "12px", opacity: "0.85" }, "✨🥚 Golden egg already used on this dragon", card);
      else if (cost !== undefined && (this.save.upEggs ?? 0) > 0) this.button(card, "✨🥚 Level up FREE (golden egg, once per dragon)", () => {
        this.save.upEggs--;
        this.save.eggUsed = [...(this.save.eggUsed ?? []), k.key];
        this.save.dlv = { ...this.save.dlv, [k.key]: l + 1 };
        this.fanfare();
        this.writeSave();
        this.renderPause();
      }, "#d8a800").style.fontSize = "14px";
    });
    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🛒 Upgrades", box);
    const ups = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px" }, "", box);
    for (const u of UPGRADES) {
      const lv = this.lv(u.id), max = lv >= u.costs.length, cost = u.costs[lv];
      const pips = "●".repeat(lv) + "○".repeat(u.costs.length - lv);
      const card = this.el("div", { display: "flex", flexDirection: "column", gap: "4px" }, "", ups);
      const buy = () => {
        this.save.gems -= cost;
        this.save.upg[u.id] = lv + 1;
        if (u.id === "hearts") this.hearts++;
        this.fanfare();
        this.writeSave();
        this.renderPause();
      };
      this.button(card, `${u.emoji} ${u.name} <span style="opacity:0.8">${pips}</span><br><small>${u.what}</small><br>${max ? "✅ MAX" : `🪙 ${cost}`}`, () => buy(), "#c8783a", max || this.save.gems < cost).style.fontSize = "15px";
    }
    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🎨 Dragon colors <small style=\"font-size:15px\">(🌈 Natural = each dragon's own colors)</small>", box);
    const sk = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "8px" }, "", box);
    DRAGON_SKINS.forEach((s, i) => {
      const owned = this.save.owned.includes(i), on = this.save.skin === i;
      const b = this.button(sk, `${s.emoji} ${s.name}<br><small>${on ? "✅ Wearing" : owned ? "Tap to wear" : `🪙 ${s.cost}`}</small>`, () => {
        if (!owned) {
          this.save.gems -= s.cost;
          this.save.owned.push(i);
        }
        this.save.skin = i;
        this.makeDragon();
        this.beep(600, 900, 0.15);
        this.renderPause();
      }, `#${s.body.toString(16).padStart(6, "0")}`, !owned && this.save.gems < s.cost);
      b.style.fontSize = "15px";
      if (on) b.style.outline = "4px solid #ffe040";
    });
    this.el("div", { fontSize: "15px", opacity: "0.85", lineHeight: "1.6" },
      "🐉 <b>Your dragon team:</b> the 4 dragons you are not can split up to hunt goblins on their own, or fly next to you. Press <b>R</b> to call them back or <b>T</b> to split them up!<br>🥚 <b>Where are the eggs?</b> 3 ring races (green start rings), 3 sky islands, pop 20 of the 30 goblin balloons (pop all 30, then pause and come back for 30 more!), and the Thunder Zeppelin (it shows up after 4 eggs).<br>❤️ Fly low over your nest to heal. 🦶 Fly low and level over flat ground to land, then walk onto the ✨🥚 golden egg in your nest. Each dragon can get one free level up from a golden egg!", box);
  }

  private showWin() {
    const w = this.ui.win;
    w.style.display = "flex";
    w.innerHTML = "";
    if (document.pointerLockElement) document.exitPointerLock();
    this.paused = true;
    this.el("div", { fontSize: "64px", fontWeight: "900", textShadow: "0 4px 10px rgba(0,0,0,0.5)" }, "🎉 YOU DID IT! 🎉", w);
    this.el("div", { fontSize: "24px", maxWidth: "640px", textShadow: "0 2px 4px rgba(0,0,0,0.6)" }, "You rescued all 8 dragon eggs! The baby dragons hatched and now they will fly with you everywhere. 🐉🐉🐉", w);
    this.button(w, "🐉 Keep flying with my babies!", () => {
      w.style.display = "none";
      this.paused = false;
      this.renderer.domElement.requestPointerLock?.();
    }, "#e8503a").style.fontSize = "24px";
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

  /** The nearest thing left to do, for the 🎯 arrow. */
  private nextGoal(): { name: string; at: THREE.Vector3 } | undefined {
    const list: Array<{ name: string; at: THREE.Vector3 }> = [];
    this.courses.forEach((c) => !this.save.eggs.includes(c.egg) && list.push({ name: `🏁 ${c.name}`, at: c.pts[0] }));
    for (const i of this.isles) if (i.eggObj) list.push({ name: "🥚 Sky Island Egg", at: i.pos });
    if (this.boss) list.push({ name: "⚡ Thunder Zeppelin", at: this.boss.rig.root.position });
    if (!this.save.eggs.includes("goblins")) {
      let best: Balloon | undefined, bd = Infinity;
      for (const b of this.balloons) {
        const d = b.g.position.distanceTo(this.pos);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
      if (best) list.push({ name: "🎈 Goblin Balloon", at: best.g.position });
    }
    let best: { name: string; at: THREE.Vector3 } | undefined, bd = Infinity;
    for (const g of list) {
      const d = g.at.distanceTo(this.pos);
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    return best;
  }

  private hudT = 0;
  private updateHud() {
    const max = this.maxHearts();
    const kd = this.kind();
    this.ui.stats.innerHTML = `${kd.emoji} ${kd.name} <small style="opacity:0.8">(1-5 to change)</small><br>❤️ ${Math.max(0, this.hearts)}/${max} <span style="display:inline-block;width:110px;height:12px;border-radius:6px;background:rgba(0,0,0,0.45);border:2px solid #fff;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${(Math.max(0, this.hearts) / max) * 100}%;background:linear-gradient(90deg,#ff3a5a,#ff8aa0)"></span></span><br>🪙 ${this.save.gems} &nbsp; 🥚 ${this.save.eggs.length}/${EGGS_TOTAL}<br>🎈 ${this.save.eggs.includes("goblins") ? `${this.balloons.length}/${BALLOONS} left` : `${Math.min(this.save.popped.length, BALLOON_EGG)}/${BALLOON_EGG}`} &nbsp; ✨🥚 ${this.save.upEggs ?? 0}${this.walking ? "<br><small>🦶 Walking · Shift to fly</small>" : ""}`;
    (this.ui.stam.firstChild as HTMLElement).style.width = `${(this.stamina / this.maxStamina()) * 100}%`;
    if (this.race) {
      const c = this.courses[this.race.c];
      this.ui.race.style.display = "block";
      this.ui.race.innerHTML = `🏁 Ring ${this.race.next}/${c.pts.length} · ⏱️ ${this.race.t.toFixed(1)}s`;
      this.ui.race.style.background = this.race.t < 5 ? "rgba(220,40,40,0.8)" : "rgba(200,140,0,0.7)";
    } else this.ui.race.style.display = "none";
    if (this.boss && this.boss.rig.root.position.distanceTo(this.pos) < 300) {
      this.ui.boss.style.display = "block";
      const pct = (this.boss.hp / BOSS_HP) * 100;
      this.ui.boss.innerHTML = `⚡ Captain Grumbolt's Thunder Zeppelin<div style="margin-top:6px;height:16px;border-radius:8px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#a040ff,#ff4060)"></div></div>`;
    } else this.ui.boss.style.display = "none";

    this.hudT -= 1;
    if (this.hudT > 0) return;
    this.hudT = 3;
    const g = this.nextGoal();
    if (g) {
      const dx = g.at.x - this.pos.x, dz = g.at.z - this.pos.z;
      const rel = angleDiff(Math.atan2(dx, dz), this.yaw);
      const up = g.at.y - this.pos.y > 25 ? " ⬆️ fly up" : g.at.y - this.pos.y < -25 ? " ⬇️ fly down" : "";
      this.ui.goal.innerHTML = `🎯 ${g.name} · ${Math.round(Math.hypot(dx, dz))} m${up}<br><span style="display:inline-block;font-size:30px;transform:rotate(${-rel}rad)">⬆</span>`;
    } else this.ui.goal.innerHTML = this.save.won ? "🎉 All eggs rescued! Enjoy the sky!" : "";
    this.drawMap();
  }

  private drawMap() {
    const c = this.mapCtx, S = 180, k = S / 1200;
    const px = (x: number) => (x / 1200 + 0.5) * S, pz = (z: number) => (z / 1200 + 0.5) * S;
    c.clearRect(0, 0, S, S);
    c.drawImage(this.mapBase, 0, 0);
    const dot = (x: number, z: number, r: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(px(x), pz(z), r, 0, Math.PI * 2);
      c.fill();
    };
    c.strokeStyle = "#fff";
    c.lineWidth = 1.5;
    for (const b of this.balloons) dot(b.anchor.x, b.anchor.z, 2.2, "#ff3a3a");
    for (const g of this.gliders) dot(g.g.position.x, g.g.position.z, 2, "#ff9a30");
    this.courses.forEach((co) => {
      if (this.race && this.courses[this.race.c] === co) dot(co.pts[this.race.next].x, co.pts[this.race.next].z, 4, "#ffe040");
      else if (!this.save.eggs.includes(co.egg)) dot(co.pts[0].x, co.pts[0].z, 4, "#5aff5a");
    });
    for (const i of this.isles) dot(i.pos.x, i.pos.z, i.r * k + 1, i.eggObj ? "#ffe070" : "#9a8a7a");
    if (this.boss) dot(this.boss.rig.root.position.x, this.boss.rig.root.position.z, 6, "#a040ff");
    for (const b of this.buddies) dot(b.rig.root.position.x, b.rig.root.position.z, 3.5, `#${b.kind.colors.body.toString(16).padStart(6, "0")}`);
    c.font = "14px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("🏠", px(0), pz(0));
    c.save();
    c.translate(px(this.pos.x), pz(this.pos.z));
    c.rotate(Math.atan2(Math.sin(this.yaw), -Math.cos(this.yaw)));
    c.fillStyle = "#fff";
    c.strokeStyle = "#000";
    c.beginPath();
    c.moveTo(0, -7);
    c.lineTo(5, 5);
    c.lineTo(0, 2);
    c.lineTo(-5, 5);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
