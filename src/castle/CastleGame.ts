// Castle Defense: build towers along the road to stop waves of goblins from reaching your castle.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";

type TowerType = "archer" | "cannon" | "ice" | "zap";
interface TowerDef { id: TowerType; name: string; emoji: string; desc: string; cost: number; range: number; rate: number; dmg: number; air: boolean; color: string }
const TOWERS: TowerDef[] = [
  { id: "archer", name: "Archer", emoji: "🏹", desc: "Fast arrows. Hits flying bats too", cost: 50, range: 14, rate: 0.55, dmg: 9, air: true, color: "#3aa84a" },
  { id: "cannon", name: "Cannon", emoji: "💣", desc: "Big boom that hits lots of goblins. Can't hit bats", cost: 90, range: 12, rate: 1.7, dmg: 28, air: false, color: "#5a5a6a" },
  { id: "ice", name: "Ice", emoji: "❄️", desc: "Freezes goblins so they walk slow", cost: 70, range: 11, rate: 1.1, dmg: 4, air: true, color: "#3aa8d8" },
  { id: "zap", name: "Lightning", emoji: "⚡", desc: "Zaps jump from goblin to goblin", cost: 140, range: 13, rate: 1.4, dmg: 22, air: true, color: "#8a5ad8" },
];
function stats(d: TowerDef, lvl: number) {
  const i = lvl - 1;
  return {
    range: d.range * [1, 1.12, 1.25][i],
    rate: d.rate * [1, 0.88, 0.75][i],
    dmg: d.dmg * [1, 1.7, 2.8][i],
    splash: d.id === "cannon" ? [4.5, 5.2, 6][i] : d.id === "ice" && lvl === 3 ? 3.5 : 0,
    slow: [0.55, 0.45, 0.32][i],
    chain: [3, 4, 6][i],
  };
}
const upCost = (d: TowerDef, lvl: number) => Math.round(d.cost * (lvl === 1 ? 0.9 : 1.6));

type EnemyType = "goblin" | "wolf" | "orc" | "bat" | "king";
const ENEMIES: Record<EnemyType, { hp: number; speed: number; gold: number; leak: number; fly: boolean; height: number }> = {
  goblin: { hp: 32, speed: 5, gold: 5, leak: 1, fly: false, height: 3 },
  wolf: { hp: 24, speed: 9, gold: 6, leak: 1, fly: false, height: 3.4 },
  orc: { hp: 130, speed: 3.3, gold: 14, leak: 2, fly: false, height: 4.6 },
  bat: { hp: 26, speed: 6.5, gold: 7, leak: 1, fly: true, height: 6.5 },
  king: { hp: 1600, speed: 2.2, gold: 200, leak: 10, fly: false, height: 8.5 },
};
const DIFFS = [
  { name: "Really Easy", emoji: "🍼", color: "#5ad85a", k: 0.45 },
  { name: "Easy", emoji: "🙂", color: "#3aa8d8", k: 0.75 },
  { name: "Medium", emoji: "😐", color: "#8a8ad8", k: 0.9 },
  { name: "Hard", emoji: "😤", color: "#e8a030", k: 1.05 },
  { name: "Very Hard", emoji: "😈", color: "#d8483a", k: 1.35 },
  { name: "World Ending", emoji: "☠️", color: "#5a1a6a", k: 1.8 },
];
const T = 4; // one tile
const GW = 22, GH = 14; // tiles you can build on
// The goblin road, in tiles. It starts at the dark cave and ends at your castle.
const ROUTE: [number, number][] = [[-3, 2], [5, 2], [5, 10], [11, 10], [11, 3], [17, 3], [17, 11], [24, 11]];
const START_GOLD = 250;
const START_LIVES = 20;
const SAVE_KEY = "castle-defense-save";
const DIFF_KEY = "castle-defense-difficulty";
const BEST_KEY = "castle-defense-best";

const tileToWorld = (tx: number, tz: number) => new THREE.Vector3((tx - GW / 2 + 0.5) * T, 0, (tz - GH / 2 + 0.5) * T);

interface Enemy { type: EnemyType; g: THREE.Group; bar: THREE.Group; barFg: THREE.Mesh; ice: THREE.Mesh; wings: THREE.Object3D[]; d: number; hp: number; max: number; speed: number; slowT: number; slowK: number; bob: number; dead: boolean; pos: THREE.Vector3 }
interface Tower { def: TowerDef; tx: number; tz: number; lvl: number; spent: number; g: THREE.Group; head: THREE.Object3D; cd: number; pos: THREE.Vector3 }
interface Shot { m: THREE.Mesh; kind: TowerType; target: Enemy | null; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; dmg: number; splash: number; slow: number }
interface Bit { m: THREE.Mesh; vel: THREE.Vector3; life: number; grow: number; fall: boolean }
interface Progress { diff: number; wave: number; gold: number; lives: number; towers: { id: TowerType; tx: number; tz: number; lvl: number; spent: number }[] }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// --- Models ---
const goblinCache = new Map<string, THREE.Group>();
function goblinBody(skin: number, big: boolean, crown: boolean): THREE.Group {
  const key = `${skin}-${big}-${crown}`;
  let base = goblinCache.get(key);
  if (!base) {
    const g = new THREE.Group();
    const S = toon(skin), cloth = toon(big ? 0x5a3a2a : 0x8a5a2a), eye = glow(0xffe040);
    put(new THREE.CapsuleGeometry(0.55, 0.7, 4, 8), cloth, 0, 1.1, 0, g);
    put(new THREE.SphereGeometry(0.6, 10, 8), S, 0, 2.15, 0, g);
    for (const s of [-1, 1]) {
      put(new THREE.ConeGeometry(0.18, 0.7, 6), S, s * 0.65, 2.3, 0, g).rotation.z = -s * 1.2;
      put(new THREE.SphereGeometry(0.1, 6, 4), eye, s * 0.22, 2.25, 0.5, g);
      put(new THREE.CapsuleGeometry(0.15, 0.6, 3, 6), S, s * 0.6, 1.2, 0.1, g).rotation.z = s * 0.3;
      put(new THREE.CapsuleGeometry(0.17, 0.4, 3, 6), S, s * 0.25, 0.35, 0, g);
    }
    put(new THREE.ConeGeometry(0.12, 0.35, 5), S, 0, 2.1, 0.62, g).rotation.x = Math.PI / 2;
    put(new THREE.BoxGeometry(0.25, 1.3, 0.25), toon(0x6a4a2a), 0.75, 1.4, 0.45, g).rotation.x = 0.5;
    if (big) put(new THREE.SphereGeometry(0.66, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a8a92, metalness: 0.7, roughness: 0.35 }), 0, 2.25, 0, g);
    if (crown) {
      put(new THREE.CylinderGeometry(0.5, 0.45, 0.35, 8, 1, true), glow(0xffd23a), 0, 2.8, 0, g);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        put(new THREE.ConeGeometry(0.12, 0.35, 4), glow(0xffd23a), Math.sin(a) * 0.45, 3.1, Math.cos(a) * 0.45, g);
      }
    }
    base = bake(g);
    goblinCache.set(key, base);
  }
  return base.clone();
}
let wolfBase: THREE.Group | null = null;
function enemyModel(type: EnemyType): { g: THREE.Group; wings: THREE.Object3D[] } {
  const g = new THREE.Group();
  const wings: THREE.Object3D[] = [];
  if (type === "goblin") g.add(goblinBody(0x5aa83a, false, false));
  else if (type === "orc") { const b = goblinBody(0x3a6a2a, true, false); b.scale.setScalar(1.6); g.add(b); }
  else if (type === "king") { const b = goblinBody(0x7ac83a, false, true); b.scale.setScalar(2.8); g.add(b); }
  else if (type === "wolf") {
    if (!wolfBase) {
      const w = new THREE.Group();
      const F = toon(0x6a6a72), D = toon(0x3a3a42);
      put(new THREE.BoxGeometry(1.2, 1, 2.4), F, 0, 1.3, 0, w);
      put(new THREE.BoxGeometry(0.9, 0.8, 1), F, 0, 1.8, 1.4, w);
      put(new THREE.BoxGeometry(0.5, 0.4, 0.6), D, 0, 1.6, 2.1, w);
      for (const s of [-1, 1]) {
        put(new THREE.ConeGeometry(0.2, 0.5, 4), F, s * 0.3, 2.4, 1.3, w);
        put(new THREE.SphereGeometry(0.09, 6, 4), glow(0xffe040), s * 0.25, 1.95, 1.9, w);
        for (const z of [-0.8, 0.8]) put(new THREE.BoxGeometry(0.3, 0.9, 0.3), D, s * 0.4, 0.45, z, w);
      }
      put(new THREE.BoxGeometry(0.25, 0.25, 1), F, 0, 1.6, -1.6, w).rotation.x = -0.5;
      wolfBase = bake(w);
    }
    g.add(wolfBase.clone());
    const rider = goblinBody(0x5aa83a, false, false);
    rider.scale.setScalar(0.6);
    rider.position.set(0, 1.5, -0.2);
    g.add(rider);
  } else {
    // Bats flap their wings, so they are not baked.
    const P = toon(0x6a3a8a);
    put(new THREE.SphereGeometry(0.7, 10, 8), P, 0, 0, 0, g);
    for (const s of [-1, 1]) {
      put(new THREE.SphereGeometry(0.1, 6, 4), glow(0xff3a3a), s * 0.25, 0.15, 0.6, g);
      put(new THREE.ConeGeometry(0.15, 0.4, 4), P, s * 0.3, 0.7, 0, g);
      const wing = new THREE.Group();
      wing.position.set(s * 0.5, 0, 0);
      const geo = new THREE.PlaneGeometry(1.8, 1).translate(s * 0.9, 0, 0).rotateX(-Math.PI / 2);
      put(geo, toon(0x4a2a6a, { side: THREE.DoubleSide }), 0, 0, 0, wing);
      g.add(wing);
      wings.push(wing);
    }
  }
  return { g, wings };
}
function towerModel(d: TowerDef, lvl: number): { g: THREE.Group; head: THREE.Object3D } {
  const g = new THREE.Group();
  const stone = toon(0xa8a8a0), dark = toon(0x6a6a68);
  put(new THREE.CylinderGeometry(1.5, 1.8, 2.5, 8), stone, 0, 1.25, 0, g);
  put(new THREE.CylinderGeometry(1.7, 1.7, 0.3, 8), dark, 0, 2.5, 0, g);
  for (let i = 0; i < lvl; i++) put(new THREE.CylinderGeometry(1.66 - i * 0.05, 1.7 - i * 0.05, 0.22, 8), glow(0xffd23a), 0, 0.5 + i * 0.6, 0, g);
  const head = new THREE.Group();
  head.position.y = 2.65;
  g.add(head);
  const wood = toon(0x8a5a2a), metal = new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.7, roughness: 0.35 });
  if (d.id === "archer") {
    put(new THREE.BoxGeometry(3, 0.4, 3), wood, 0, 0.2, 0, head);
    for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) put(new THREE.CylinderGeometry(0.12, 0.12, 2, 5), wood, x, 1.2, z, head);
    put(new THREE.ConeGeometry(2.3, 1.6, 4), toon(0xd8283a), 0, 2.9, 0, head).rotation.y = Math.PI / 4;
    put(new THREE.BoxGeometry(0.3, 0.3, 1.8), wood, 0, 1, 0.5, head);
    put(new THREE.BoxGeometry(1.8, 0.15, 0.15), wood, 0, 1, 1.2, head);
  } else if (d.id === "cannon") {
    put(new THREE.SphereGeometry(1, 10, 8), metal, 0, 0.6, 0, head);
    const b = put(new THREE.CylinderGeometry(0.42, 0.55, 2.4, 10), metal, 0, 0.9, 0.9, head);
    b.rotation.x = Math.PI / 2 - 0.3;
  } else if (d.id === "ice") {
    put(new THREE.OctahedronGeometry(1.1), glow(0x9ae8ff, 0.9), 0, 1.6, 0, head).scale.set(1, 1.6, 1);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      put(new THREE.OctahedronGeometry(0.4), glow(0xdaf8ff, 0.9), Math.sin(a) * 1.1, 0.6, Math.cos(a) * 1.1, head);
    }
  } else {
    put(new THREE.CylinderGeometry(0.25, 0.4, 2.6, 8), metal, 0, 1.3, 0, head);
    for (let i = 0; i < 3; i++) put(new THREE.CylinderGeometry(0.7 - i * 0.15, 0.7 - i * 0.15, 0.12, 12), toon(0xc88a3a), 0, 0.6 + i * 0.6, 0, head);
    put(new THREE.SphereGeometry(0.8, 12, 10), glow(0xc8a0ff, 0.9), 0, 3, 0, head);
  }
  return { g, head };
}

const BIT_GEO = new THREE.SphereGeometry(1, 6, 4);
const BOOM_MATS = [glow(0xffe040, 0.95), glow(0xff8a2a, 0.9), glow(0x5a5a5a, 0.6)];
const ICE_MAT = glow(0xbaf0ff, 0.9);
const ZAP_MAT = glow(0xd8b8ff, 0.95);
const GREEN_MAT = glow(0x7ad83a, 0.9);
const MAX_BITS = 500;

export class CastleGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1500);
  private raycaster = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private last = performance.now();
  private keys = new Set<string>();
  private audio: AudioContext | null = null;
  private mode: "title" | "build" | "wave" | "over" = "title";
  private paused = false;
  private speed = 1;
  private diff = 1;

  private grid = new Uint8Array(GW * GH); // 0 grass, 1 road, 2 tower
  private path: { a: THREE.Vector3; dir: THREE.Vector3; len: number; at: number }[] = [];
  private pathLen = 0;
  private castle!: THREE.Group;
  private castleShake = 0;

  private camTarget = new THREE.Vector3(4, 0, 0);
  private camYaw = 0;
  private camPitch = 0.95;
  private camDist = 78;
  private drag: { x: number; y: number; moved: boolean } | null = null;
  private hover: { tx: number; tz: number } | null = null;
  private highlight!: THREE.Mesh;
  private rangeRing!: THREE.Mesh;

  private enemies: Enemy[] = [];
  private towers: Tower[] = [];
  private shots: Shot[] = [];
  private bits: Bit[] = [];
  private zaps: { m: THREE.Mesh; life: number }[] = [];
  private pops: { el: HTMLDivElement; at: THREE.Vector3; t: number }[] = [];
  private buildType: TowerDef | null = null;
  private selected: Tower | null = null;

  private gold = START_GOLD;
  private lives = START_LIVES;
  private wave = 1;
  private best = 0;
  private queue: EnemyType[] = [];
  private spawnT = 0;
  private toastT = 0;
  private ui = {} as { top: HTMLDivElement; bar: HTMLDivElement; panel: HTMLDivElement; toast: HTMLDivElement; menu: HTMLDivElement; flash: HTMLDivElement; towerBtns: HTMLButtonElement[]; go: HTMLButtonElement; speedBtn: HTMLButtonElement };
  private flash = 0;

  constructor(host: HTMLElement) {
    try {
      this.best = Number(localStorage.getItem(BEST_KEY)) || 0;
      const d = localStorage.getItem(DIFF_KEY);
      if (d !== null && Number(d) >= 0 && Number(d) < DIFFS.length) this.diff = Number(d);
    } catch { /* no saving */ }
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.background = new THREE.Color(0x9ad0f0);
    this.scene.fog = new THREE.Fog(0x9ad0f0, 160, 420);
    this.scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x5a7a3a, 1.4));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2);
    sun.position.set(60, 120, 40);
    this.scene.add(sun);
    this.buildMap();
    this.buildUi();
    this.bindInput();
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }
  private get k() { return DIFFS[this.diff].k; }

  // --- The map ---
  private buildMap() {
    const s = this.scene;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), toon(0x6aa84a));
    grass.position.y = -0.05;
    s.add(grass);
    // Mark the road tiles.
    for (let i = 0; i < ROUTE.length - 1; i++) {
      const [ax, az] = ROUTE[i], [bx, bz] = ROUTE[i + 1];
      const sx = Math.sign(bx - ax), sz = Math.sign(bz - az);
      for (let x = ax, z = az; ; x += sx, z += sz) {
        if (x >= 0 && x < GW && z >= 0 && z < GH) this.grid[z * GW + x] = 1;
        if (x === bx && z === bz) break;
      }
    }
    // The road the goblins walk along.
    const pts = ROUTE.map(([x, z]) => tileToWorld(x, z));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = a.distanceTo(b);
      this.path.push({ a, dir: b.clone().sub(a).normalize(), len, at: this.pathLen });
      this.pathLen += len;
    }
    const tiles = new THREE.Group();
    const g1 = toon(0x7ab85a), g2 = toon(0x6aac4e), dirt = toon(0xc8a070), edge = toon(0xa8804a);
    for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) {
      const p = tileToWorld(x, z);
      const road = this.grid[z * GW + x] === 1;
      put(new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2), road ? dirt : (x + z) % 2 ? g1 : g2, p.x, road ? 0.04 : 0.02, p.z, tiles);
    }
    // Road outside the build area (to the cave and the castle).
    for (const [x, z] of [[-1, 2], [-2, 2], [-3, 2], [22, 11], [23, 11]]) {
      const p = tileToWorld(x, z);
      put(new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2), dirt, p.x, 0.04, p.z, tiles);
    }
    // A little fence around the build area.
    const half = { x: (GW * T) / 2, z: (GH * T) / 2 };
    for (let x = -half.x; x <= half.x; x += 4) for (const z of [-half.z - 0.5, half.z + 0.5]) put(new THREE.BoxGeometry(0.3, 1.2, 0.3), edge, x, 0.6, z, tiles);
    // Trees and rocks around the outside.
    for (let i = 0; i < 260; i++) {
      const x = rand(-200, 200), z = rand(-140, 140);
      if (Math.abs(x) < half.x + 4 && Math.abs(z) < half.z + 4) continue;
      if (Math.abs(z - tileToWorld(0, 11).z) < 12 && x > half.x - 4 && x < half.x + 30) continue;
      if (Math.abs(z - tileToWorld(0, 2).z) < 10 && x < -half.x + 4 && x > -half.x - 24) continue;
      if (Math.random() < 0.8) {
        const h = rand(2, 4);
        put(new THREE.CylinderGeometry(0.4, 0.6, h, 6), toon(0x6a4a2a), x, h / 2, z, tiles);
        put(new THREE.ConeGeometry(rand(2, 3), rand(4, 6), 7), toon(pick([0x2a7a3a, 0x3a8a3a, 0x2a6a32])), x, h + 2.2, z, tiles);
      } else put(new THREE.DodecahedronGeometry(rand(0.8, 2)), toon(0x8a8a88), x, 0.5, z, tiles);
    }
    // The goblin cave.
    const cave = tileToWorld(-3, 2);
    put(new THREE.DodecahedronGeometry(8), toon(0x6a6a70), cave.x - 6, 2, cave.z, tiles).scale.set(1, 0.9, 1.3);
    put(new THREE.CircleGeometry(3.2, 16), glow(0x1a0a2a), cave.x + 1.8, 3, cave.z, tiles).rotation.y = Math.PI / 2;
    put(new THREE.RingGeometry(3.2, 3.8, 16), glow(0x8a3aff, 0.8), cave.x + 1.85, 3, cave.z, tiles).rotation.y = Math.PI / 2;
    s.add(bake(tiles));
    // Your castle.
    const c = new THREE.Group();
    const wall = toon(0xd8d0c0), roof = toon(0x2a5ad8);
    put(new THREE.BoxGeometry(10, 6, 10), wall, 0, 3, 0, c);
    for (let i = -2; i <= 2; i++) for (const sd of [-1, 1]) {
      put(new THREE.BoxGeometry(1, 1, 1), wall, i * 2, 6.5, sd * 4.5, c);
      put(new THREE.BoxGeometry(1, 1, 1), wall, sd * 4.5, 6.5, i * 2, c);
    }
    for (const x of [-5, 5]) for (const z of [-5, 5]) {
      put(new THREE.CylinderGeometry(1.8, 2, 9, 10), wall, x, 4.5, z, c);
      put(new THREE.ConeGeometry(2.3, 4, 10), roof, x, 11, z, c);
    }
    put(new THREE.CylinderGeometry(2.5, 2.8, 13, 10), wall, 0, 6.5, 0, c);
    put(new THREE.ConeGeometry(3.2, 5, 10), roof, 0, 15.5, 0, c);
    put(new THREE.CylinderGeometry(0.1, 0.1, 4, 5), toon(0x5a5a5a), 0, 19.5, 0, c);
    put(new THREE.PlaneGeometry(2.4, 1.4), toon(0xd8283a, { side: THREE.DoubleSide }), 1.2, 20.6, 0, c);
    put(new THREE.BoxGeometry(0.5, 4, 3.4), toon(0x5a3a1a), -5.1, 2, 0, c);
    this.castle = new THREE.Group();
    this.castle.add(bake(c));
    this.castle.position.copy(tileToWorld(24, 11)).add(new THREE.Vector3(2, 0, 0));
    s.add(this.castle);
    // Build helpers.
    this.highlight = new THREE.Mesh(new THREE.PlaneGeometry(T - 0.3, T - 0.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5aff5a, transparent: true, opacity: 0.45, depthWrite: false }));
    this.highlight.position.y = 0.1;
    this.highlight.visible = false;
    s.add(this.highlight);
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
    this.rangeRing.position.y = 0.15;
    this.rangeRing.visible = false;
    s.add(this.rangeRing);
  }
  private posAt(d: number, out: THREE.Vector3): THREE.Vector3 {
    let seg = this.path[this.path.length - 1];
    for (const p of this.path) if (d < p.at + p.len) { seg = p; break; }
    return out.copy(seg.a).addScaledVector(seg.dir, Math.min(seg.len, d - seg.at));
  }
  private dirAt(d: number): THREE.Vector3 {
    for (const p of this.path) if (d < p.at + p.len) return p.dir;
    return this.path[this.path.length - 1].dir;
  }

  // --- Screens ---
  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", ...style });
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }
  private button(label: string, color: string, parent: HTMLElement, onClick: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", fontSize: "20px", fontWeight: "900", color: "#fff", background: color, border: "3px solid #fff", borderRadius: "14px", padding: "10px 18px", cursor: "pointer", boxShadow: "0 4px 10px rgba(0,0,0,0.3)", textShadow: "0 1px 3px #000" });
    b.onclick = (e) => { e.stopPropagation(); this.wakeAudio(); onClick(); };
    b.onmousedown = (e) => e.stopPropagation();
    parent.appendChild(b);
    return b;
  }
  private buildUi() {
    const sh = "0 2px 4px rgba(0,0,0,0.7)";
    this.ui.flash = this.div({ position: "fixed", inset: "0", pointerEvents: "none", background: "radial-gradient(transparent 45%, rgba(255,0,0,0.6))", opacity: "0" });
    this.ui.top = this.div({ position: "fixed", left: "50%", top: "10px", transform: "translateX(-50%)", fontSize: "23px", fontWeight: "900", textShadow: sh, background: "rgba(0,0,0,0.35)", padding: "8px 20px", borderRadius: "14px", whiteSpace: "nowrap" });
    this.ui.bar = this.div({ position: "fixed", left: "50%", bottom: "12px", transform: "translateX(-50%)", display: "flex", gap: "8px", alignItems: "stretch", flexWrap: "wrap", justifyContent: "center" });
    this.ui.towerBtns = TOWERS.map((d, i) => {
      const b = this.button(`<div style="font-size:30px">${d.emoji}</div>${d.name}<div style="font-size:15px">💰 ${d.cost}</div><div style="font-size:11px;font-weight:normal;opacity:0.85">key ${i + 1}</div>`, d.color, this.ui.bar, () => this.chooseBuild(d));
      Object.assign(b.style, { width: "108px", padding: "6px", fontSize: "17px" });
      b.title = d.desc;
      return b;
    });
    this.ui.go = this.button("", "#d8483a", this.ui.bar, () => this.startWave());
    Object.assign(this.ui.go.style, { width: "170px", fontSize: "19px" });
    this.ui.speedBtn = this.button("⏩ 1x", "#4a6a8a", this.ui.bar, () => { this.speed = this.speed >= 3 ? 1 : this.speed + 1; this.ui.speedBtn.innerHTML = `⏩ ${this.speed}x`; });
    this.button("⏸️", "#4a6a8a", this.ui.bar, () => this.showPause());
    this.ui.panel = this.div({ position: "fixed", right: "14px", top: "70px", width: "250px", fontSize: "17px", textShadow: sh, background: "rgba(20,25,50,0.82)", padding: "12px 14px", borderRadius: "14px", border: "3px solid #fff", display: "none", lineHeight: "1.5" });
    this.ui.toast = this.div({ position: "fixed", left: "50%", top: "64px", transform: "translateX(-50%)", fontSize: "24px", fontWeight: "900", textShadow: sh, background: "rgba(42,90,216,0.88)", padding: "10px 22px", borderRadius: "16px", border: "3px solid #fff", display: "none", textAlign: "center", pointerEvents: "none" });
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "safe center", flexDirection: "column", gap: "12px", background: "rgba(20,30,50,0.6)", overflowY: "auto", padding: "16px 0" });
  }
  private toast(msg: string, secs = 2.5) {
    this.ui.toast.innerHTML = msg;
    this.ui.toast.style.display = "block";
    this.toastT = secs;
  }
  private openMenu(): HTMLDivElement {
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    return m;
  }
  private closeMenu() { this.ui.menu.style.display = "none"; }

  private clearField() {
    for (const e of this.enemies) { this.scene.remove(e.g); this.scene.remove(e.bar); }
    for (const t of this.towers) this.scene.remove(t.g);
    for (const s of this.shots) this.scene.remove(s.m);
    for (const b of this.bits) this.scene.remove(b.m);
    for (const z of this.zaps) this.scene.remove(z.m);
    for (const p of this.pops) p.el.remove();
    this.enemies = [];
    this.towers = [];
    this.shots = [];
    this.bits = [];
    this.zaps = [];
    this.pops = [];
    this.queue = [];
    for (let i = 0; i < this.grid.length; i++) if (this.grid[i] === 2) this.grid[i] = 0;
    this.buildType = null;
    this.selected = null;
  }

  private showTitle() {
    this.mode = "title";
    this.paused = false;
    this.clearField();
    const m = this.openMenu();
    this.div({ fontSize: "60px", fontWeight: "900", textShadow: "0 4px 0 #2a5ad8, 0 8px 16px rgba(0,0,0,0.5)" }, m, "🏰 Castle Defense");
    const saved = this.loadProgress();
    if (saved) {
      const d = DIFFS[saved.diff] ?? DIFFS[1];
      this.button(`▶ Continue your saved game<div style="font-size:15px;font-weight:normal">${d.emoji} ${d.name} · Wave ${saved.wave} · ❤️ ${saved.lives} · 💰 ${saved.gold} · 🗼 ${saved.towers.length} towers</div>`, "#3aa84a", m, () => this.loadGame(saved));
    }
    this.div({ fontSize: "19px", maxWidth: "760px", textAlign: "center", lineHeight: "1.55", background: "rgba(0,0,0,0.35)", padding: "12px 20px", borderRadius: "16px" }, m,
      "Goblins are coming out of the dark cave to attack your castle! Build towers next to the road to stop them. Beat goblins to get 💰 gold, then build more towers and upgrade them.<br><br>" +
      "🏹 <b>Archer</b> fast arrows · 💣 <b>Cannon</b> big booms · ❄️ <b>Ice</b> makes goblins slow · ⚡ <b>Lightning</b> zaps lots of goblins<br>" +
      "🖱️ <b>Click</b> a tower button, then click the grass to build · Click a tower to upgrade it · <b>Drag</b> to move the camera · <b>Scroll</b> to zoom · <b>Q/E</b> turn · <b>Space</b> starts the next wave");
    this.div({ fontSize: "21px", fontWeight: "900" }, m, "Difficulty:");
    const drow = this.div({ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }, m);
    DIFFS.forEach((d, i) => {
      const b = this.button(`${d.emoji} ${d.name}`, d.color, drow, () => {
        this.diff = i;
        try { localStorage.setItem(DIFF_KEY, String(i)); } catch { /* ignore */ }
        this.showTitle();
      });
      Object.assign(b.style, { fontSize: "17px", padding: "8px 12px", opacity: i === this.diff ? "1" : "0.55", border: i === this.diff ? "4px solid #ffd23a" : "3px solid #fff", transform: i === this.diff ? "scale(1.1)" : "" });
    });
    this.button("⚔️ New game", "#d8483a", m, () => this.newGame()).style.fontSize = "26px";
    if (this.best) this.div({ fontSize: "19px", fontWeight: "900" }, m, `🏆 Best: made it to wave ${this.best}`);
    this.button("⬅ All games", "#4a6a8a", m, () => (location.search = ""));
  }
  private newGame() {
    this.clearField();
    this.gold = START_GOLD;
    this.lives = START_LIVES;
    this.wave = 1;
    this.closeMenu();
    this.enterBuild();
    this.toast("🏹 Pick a tower at the bottom and click the grass next to the road!", 4);
  }
  private enterBuild() {
    this.mode = "build";
    this.paused = false;
    this.saveProgress();
  }
  private saveProgress() {
    const p: Progress = { diff: this.diff, wave: this.wave, gold: this.gold, lives: this.lives, towers: this.towers.map((t) => ({ id: t.def.id, tx: t.tx, tz: t.tz, lvl: t.lvl, spent: t.spent })) };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(p)); } catch { /* can't save */ }
  }
  private loadProgress(): Progress | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as Progress;
      return p.wave > 0 && p.lives > 0 && Array.isArray(p.towers) ? p : null;
    } catch { return null; }
  }
  private loadGame(p: Progress) {
    this.clearField();
    this.diff = Math.min(DIFFS.length - 1, Math.max(0, p.diff));
    this.gold = p.gold;
    this.lives = p.lives;
    this.wave = p.wave;
    for (const t of p.towers) {
      const def = TOWERS.find((d) => d.id === t.id);
      if (def) this.addTower(def, t.tx, t.tz, t.lvl, t.spent);
    }
    this.closeMenu();
    this.enterBuild();
    this.toast(`💾 Welcome back! Get ready for wave ${this.wave}`, 3);
  }
  private showPause() {
    if (this.mode !== "build" && this.mode !== "wave") return;
    this.paused = true;
    const m = this.openMenu();
    this.div({ fontSize: "54px", fontWeight: "900" }, m, "⏸️ Paused");
    const row = this.div({ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, m);
    this.button("▶ Keep playing", "#3aa84a", row, () => { this.paused = false; this.closeMenu(); });
    if (this.mode === "build") this.button("💾 Save", "#2a8ad8", row, () => { this.saveProgress(); this.toast("💾 Saved!"); });
    this.button("🔄 Start over", "#d8a03a", row, () => this.newGame());
    this.button("🏠 Title screen", "#d8483a", row, () => { if (this.mode === "build") this.saveProgress(); this.showTitle(); });
    this.div({ fontSize: "16px", opacity: "0.85", textAlign: "center" }, m, "💾 Your game saves by itself before every wave.<br>If you quit in the middle of a wave, you go back to the start of that wave.");
  }
  private gameOver() {
    this.mode = "over";
    this.speed = 1;
    this.ui.speedBtn.innerHTML = "⏩ 1x";
    if (this.wave > this.best) {
      this.best = this.wave;
      try { localStorage.setItem(BEST_KEY, String(this.best)); } catch { /* ignore */ }
    }
    this.sound("lose");
    const m = this.openMenu();
    this.div({ fontSize: "50px", fontWeight: "900", textAlign: "center" }, m, "💥 The goblins got into your castle!");
    this.div({ fontSize: "24px", textAlign: "center", lineHeight: "1.6", background: "rgba(0,0,0,0.35)", padding: "12px 22px", borderRadius: "16px" }, m, `You made it to wave <b>${this.wave}</b>.<br>🏆 Best: wave <b>${this.best}</b>`);
    const row = this.div({ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, m);
    const saved = this.loadProgress();
    if (saved) this.button(`🔄 Try wave ${saved.wave} again`, "#3aa84a", row, () => this.loadGame(saved));
    this.button("⚔️ New game", "#d8483a", row, () => this.newGame());
    this.button("🏠 Title screen", "#4a6a8a", row, () => this.showTitle());
  }

  // --- Building ---
  private chooseBuild(d: TowerDef) {
    if (this.mode !== "build" && this.mode !== "wave") return;
    this.selected = null;
    this.buildType = this.buildType === d ? null : d;
    if (this.buildType && this.gold < d.cost) this.toast(`💰 You need ${d.cost} gold for a ${d.name} tower`, 1.5);
  }
  private addTower(def: TowerDef, tx: number, tz: number, lvl = 1, spent = def.cost): Tower {
    const { g, head } = towerModel(def, lvl);
    const pos = tileToWorld(tx, tz);
    g.position.copy(pos);
    this.scene.add(g);
    const t: Tower = { def, tx, tz, lvl, spent, g, head, cd: 0, pos };
    this.towers.push(t);
    this.grid[tz * GW + tx] = 2;
    return t;
  }
  /** Build a tower on a grass tile. Returns true if it worked. */
  build(def: TowerDef, tx: number, tz: number): boolean {
    if (tx < 0 || tz < 0 || tx >= GW || tz >= GH) return false;
    const cell = this.grid[tz * GW + tx];
    if (cell === 1) { this.toast("🚫 You can't build on the road!", 1.2); return false; }
    if (cell === 2) return false;
    if (this.gold < def.cost) { this.toast(`💰 You need ${def.cost} gold (you have ${this.gold})`, 1.5); this.sound("no"); return false; }
    this.gold -= def.cost;
    const t = this.addTower(def, tx, tz);
    for (let i = 0; i < 12; i++) this.bit(t.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), BOOM_MATS[2], rand(0.4, 0.8), new THREE.Vector3(rand(-6, 6), rand(2, 6), rand(-6, 6)), 0.6, 1);
    this.sound("build");
    return true;
  }
  private upgrade(t: Tower) {
    if (t.lvl >= 3) return;
    const cost = upCost(t.def, t.lvl);
    if (this.gold < cost) { this.toast(`💰 You need ${cost} gold to upgrade`, 1.5); this.sound("no"); return; }
    this.gold -= cost;
    t.spent += cost;
    t.lvl++;
    this.scene.remove(t.g);
    const { g, head } = towerModel(t.def, t.lvl);
    g.position.copy(t.pos);
    this.scene.add(g);
    t.g = g;
    t.head = head;
    for (let i = 0; i < 16; i++) this.bit(t.pos.clone().add(new THREE.Vector3(0, 3, 0)), BOOM_MATS[0], 0.3, new THREE.Vector3(rand(-6, 6), rand(4, 10), rand(-6, 6)), 0.8, -0.5, true);
    this.sound("up");
  }
  private sell(t: Tower) {
    const back = Math.floor(t.spent * 0.7);
    this.gold += back;
    this.scene.remove(t.g);
    this.towers.splice(this.towers.indexOf(t), 1);
    this.grid[t.tz * GW + t.tx] = 0;
    this.selected = null;
    this.toast(`💰 Sold for ${back} gold`, 1.2);
    this.sound("coin");
  }
  private clickTile(tx: number, tz: number) {
    const tower = this.towers.find((t) => t.tx === tx && t.tz === tz);
    if (tower) { this.selected = tower; this.buildType = null; this.sound("click"); return; }
    if (this.buildType) { this.build(this.buildType, tx, tz); return; }
    this.selected = null;
  }

  // --- Waves ---
  private waveList(w: number): EnemyType[] {
    const list: EnemyType[] = [];
    const n = 6 + w * 2;
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      let t: EnemyType = "goblin";
      if (w >= 3 && r < 0.22) t = "wolf";
      else if ((w % 4 === 0 || w >= 9) && r < 0.4) t = "bat";
      else if (w >= 5 && r > 0.84) t = "orc";
      list.push(t);
    }
    if (w % 4 === 0) for (let i = 0; i < 4 + w / 2; i++) list.splice(Math.floor(rand(0, list.length)), 0, "bat");
    if (w % 5 === 0) for (let i = 0; i < Math.floor(w / 5) * 2; i++) list.push("orc");
    if (w % 10 === 0) list.push("king");
    return list;
  }
  private startWave() {
    if (this.mode !== "build" || this.paused) return;
    this.saveProgress();
    this.mode = "wave";
    this.queue = this.waveList(this.wave);
    this.spawnT = 0.5;
    const boss = this.queue.includes("king");
    const bats = this.queue.includes("bat");
    this.toast(boss ? `👑 Wave ${this.wave}: THE GOBLIN KING IS COMING!` : bats && this.wave % 4 === 0 ? `🦇 Wave ${this.wave}: bats! Cannons can't hit them!` : `⚔️ Wave ${this.wave}: here they come!`, 2.5);
    this.sound(boss ? "horn" : "go");
  }
  private spawn(type: EnemyType) {
    const def = ENEMIES[type];
    const { g, wings } = enemyModel(type);
    const w = this.wave - 1;
    const max = Math.round(def.hp * (1 + 0.2 * w + 0.012 * w * w) * this.k);
    const bar = new THREE.Group();
    const bw = type === "king" ? 6 : 2.4;
    put(new THREE.PlaneGeometry(bw + 0.2, 0.5), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }), 0, 0, -0.01, bar);
    const barFg = put(new THREE.PlaneGeometry(bw, 0.34).translate(bw / 2, 0, 0), new THREE.MeshBasicMaterial({ color: type === "king" ? 0xff4aff : 0x5ad85a }), -bw / 2, 0, 0, bar);
    bar.visible = false;
    const ice = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.4, 16).rotateX(-Math.PI / 2), ICE_MAT);
    ice.position.y = 0.2;
    ice.scale.setScalar(type === "king" ? 2.5 : type === "orc" ? 1.4 : 1);
    ice.visible = false;
    g.add(ice);
    const pos = new THREE.Vector3();
    this.posAt(0, pos);
    g.position.copy(pos);
    this.scene.add(g);
    this.scene.add(bar);
    const speed = def.speed * (0.85 + 0.15 * this.k) * rand(0.95, 1.05);
    this.enemies.push({ type, g, bar, barFg, ice, wings, d: 0, hp: max, max, speed, slowT: 0, slowK: 1, bob: rand(0, 6), dead: false, pos });
  }
  private hitAt(e: Enemy): THREE.Vector3 {
    return e.pos.clone().add(new THREE.Vector3(0, ENEMIES[e.type].height * 0.6, 0));
  }
  private damage(e: Enemy, dmg: number) {
    if (e.dead) return;
    e.hp -= dmg;
    if (e.hp > 0) return;
    e.dead = true;
    this.scene.remove(e.g);
    this.scene.remove(e.bar);
    this.enemies.splice(this.enemies.indexOf(e), 1);
    const gold = ENEMIES[e.type].gold;
    this.gold += gold;
    const at = this.hitAt(e);
    const size = e.type === "king" ? 4 : e.type === "orc" ? 1.6 : 1;
    for (let i = 0; i < 10 * size; i++) this.bit(at.clone(), pick([GREEN_MAT, BOOM_MATS[2], BOOM_MATS[0]]), rand(0.3, 0.7) * size, new THREE.Vector3(rand(-8, 8), rand(2, 12), rand(-8, 8)).multiplyScalar(Math.sqrt(size)), 0.8, -0.5, true);
    this.pop(`+${gold}💰`, at);
    this.sound(e.type === "king" ? "horn" : "pop");
    if (e.type === "king") this.toast("👑 You beat the GOBLIN KING!", 3);
  }
  private leak(e: Enemy) {
    e.dead = true;
    this.scene.remove(e.g);
    this.scene.remove(e.bar);
    this.enemies.splice(this.enemies.indexOf(e), 1);
    this.lives = Math.max(0, this.lives - ENEMIES[e.type].leak);
    this.castleShake = 0.5;
    this.flash = 0.5;
    this.sound("hit");
    if (this.lives <= 0) this.gameOver();
  }

  // --- Input ---
  private bindInput() {
    const c = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      this.wakeAudio();
      this.keys.add(e.code);
      if (e.code === "Space") e.preventDefault();
      if (this.mode !== "build" && this.mode !== "wave") return;
      if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
        if (this.paused) { this.paused = false; this.closeMenu(); }
        else if (e.code === "Escape" && (this.buildType || this.selected)) { this.buildType = null; this.selected = null; }
        else this.showPause();
        return;
      }
      if (this.paused || e.repeat) return;
      const n = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code);
      if (n >= 0) this.chooseBuild(TOWERS[n]);
      if (e.code === "Space") this.startWave();
      if (e.code === "KeyU" && this.selected) this.upgrade(this.selected);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    c.addEventListener("contextmenu", (e) => { e.preventDefault(); this.buildType = null; this.selected = null; });
    c.addEventListener("mousedown", (e) => {
      this.wakeAudio();
      if (e.button === 0) this.drag = { x: e.clientX, y: e.clientY, moved: false };
    });
    window.addEventListener("mousemove", (e) => {
      this.updateHover(e.clientX, e.clientY);
      const d = this.drag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 6) return;
      d.moved = true;
      d.x = e.clientX;
      d.y = e.clientY;
      const s = this.camDist * 0.0022;
      const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      this.camTarget.addScaledVector(right, -dx * s).addScaledVector(fwd, dy * s);
      this.clampCam();
    });
    window.addEventListener("mouseup", (e) => {
      const d = this.drag;
      this.drag = null;
      if (!d || d.moved || e.button !== 0 || this.paused || (this.mode !== "build" && this.mode !== "wave")) return;
      this.updateHover(e.clientX, e.clientY);
      if (this.hover) this.clickTile(this.hover.tx, this.hover.tz);
      else { this.selected = null; }
    });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.camDist = THREE.MathUtils.clamp(this.camDist * (e.deltaY > 0 ? 1.1 : 0.9), 30, 140);
    }, { passive: false });
  }
  private clampCam() {
    this.camTarget.x = THREE.MathUtils.clamp(this.camTarget.x, -70, 70);
    this.camTarget.z = THREE.MathUtils.clamp(this.camTarget.z, -50, 50);
  }
  private updateHover(x: number, y: number) {
    const ndc = new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.ground, p)) { this.hover = null; return; }
    const tx = Math.floor(p.x / T + GW / 2), tz = Math.floor(p.z / T + GH / 2);
    this.hover = tx >= 0 && tz >= 0 && tx < GW && tz < GH ? { tx, tz } : null;
  }

  // --- Sound ---
  private wakeAudio() {
    if (!this.audio) { try { this.audio = new AudioContext(); } catch { /* no sound */ } }
    if (this.audio?.state === "suspended") void this.audio.resume();
  }
  private beep(freq: number, to: number, dur: number, type: OscillatorType = "sine", vol = 0.1, delay = 0) {
    const a = this.audio;
    if (!a) return;
    const t0 = a.currentTime + delay;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur);
  }
  private noise(dur: number, vol: number, freq = 800) {
    const a = this.audio;
    if (!a) return;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq;
    const g = a.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(a.destination);
    src.start();
  }
  private soundT: Record<string, number> = {};
  private sound(kind: string) {
    // Don't play the same little sound too many times at once.
    const now = performance.now();
    if (["arrow", "pop", "zap", "ice", "boom"].includes(kind) && now - (this.soundT[kind] ?? 0) < 60) return;
    this.soundT[kind] = now;
    switch (kind) {
      case "arrow": this.beep(900, 500, 0.08, "triangle", 0.04); break;
      case "boom": this.noise(0.5, 0.25, 500); this.beep(110, 40, 0.4, "sine", 0.15); break;
      case "ice": this.beep(1500, 2200, 0.12, "sine", 0.04); break;
      case "zap": this.noise(0.15, 0.12, 4000); this.beep(1200, 200, 0.15, "sawtooth", 0.04); break;
      case "pop": this.beep(500, 900, 0.08, "square", 0.04); break;
      case "coin": [988, 1318].forEach((f, i) => this.beep(f, f, 0.1, "square", 0.05, i * 0.07)); break;
      case "build": this.noise(0.2, 0.2, 700); this.beep(300, 600, 0.15, "triangle", 0.1); break;
      case "up": [523, 659, 784, 1046].forEach((f, i) => this.beep(f, f, 0.12, "triangle", 0.1, i * 0.06)); break;
      case "hit": this.noise(0.4, 0.35, 400); this.beep(200, 60, 0.3, "square", 0.1); break;
      case "no": this.beep(200, 150, 0.15, "square", 0.06); break;
      case "click": this.beep(700, 700, 0.05, "triangle", 0.06); break;
      case "go": [392, 523, 659].forEach((f, i) => this.beep(f, f, 0.18, "square", 0.06, i * 0.12)); break;
      case "horn": this.beep(150, 120, 1, "sawtooth", 0.1); this.beep(225, 180, 1, "sawtooth", 0.06); break;
      case "win": [523, 659, 784, 1046, 1318].forEach((f, i) => this.beep(f, f, 0.16, "triangle", 0.1, i * 0.08)); break;
      case "lose": [392, 330, 262, 196].forEach((f, i) => this.beep(f, f * 0.95, 0.3, "triangle", 0.1, i * 0.22)); break;
    }
  }

  // --- Effects ---
  private bit(at: THREE.Vector3, mat: THREE.Material, size: number, vel: THREE.Vector3, life: number, grow: number, fall = false) {
    if (this.bits.length >= MAX_BITS) return;
    const m = new THREE.Mesh(BIT_GEO, mat);
    m.position.copy(at);
    m.scale.setScalar(size);
    this.scene.add(m);
    this.bits.push({ m, vel, life, grow, fall });
  }
  private pop(text: string, at: THREE.Vector3) {
    if (this.pops.length > 25) return;
    const el = this.div({ position: "fixed", fontSize: "20px", fontWeight: "900", color: "#ffd23a", textShadow: "0 0 3px #000, 2px 2px 0 #000", pointerEvents: "none", transform: "translate(-50%,-50%)" }, document.body, text);
    this.pops.push({ el, at: at.clone(), t: 0.9 });
  }
  private zapLine(a: THREE.Vector3, b: THREE.Vector3) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 1).translate(0, 0, 0.5), ZAP_MAT);
    m.position.copy(a);
    m.lookAt(b);
    m.scale.z = a.distanceTo(b);
    this.scene.add(m);
    this.zaps.push({ m, life: 0.15 });
  }

  // --- Every frame ---
  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const realDt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const playing = this.mode === "build" || this.mode === "wave";
    if (playing && !this.paused) {
      const dt = realDt * this.speed;
      // Run fast speeds in small steps so nothing skips through.
      const steps = Math.ceil(this.speed);
      for (let i = 0; i < steps && (this.mode === "build" || this.mode === "wave"); i++) this.update(dt / steps);
      this.moveCamera(realDt);
    } else if (this.mode === "title") this.camYaw += realDt * 0.08;
    this.placeCamera();
    this.updateHelpers();
    this.updateUi(realDt);
    this.renderer.render(this.scene, this.camera);
  }
  private moveCamera(dt: number) {
    const k = this.keys;
    const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const sp = this.camDist * 0.9 * dt;
    if (k.has("KeyW") || k.has("ArrowUp")) this.camTarget.addScaledVector(fwd, sp);
    if (k.has("KeyS") || k.has("ArrowDown")) this.camTarget.addScaledVector(fwd, -sp);
    if (k.has("KeyA") || k.has("ArrowLeft")) this.camTarget.addScaledVector(right, -sp);
    if (k.has("KeyD") || k.has("ArrowRight")) this.camTarget.addScaledVector(right, sp);
    if (k.has("KeyQ")) this.camYaw -= dt * 1.5;
    if (k.has("KeyE")) this.camYaw += dt * 1.5;
    this.clampCam();
  }
  private placeCamera() {
    const c = this.camera, p = this.camPitch;
    c.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * Math.cos(p) * this.camDist,
      Math.sin(p) * this.camDist,
      this.camTarget.z + Math.cos(this.camYaw) * Math.cos(p) * this.camDist,
    );
    c.lookAt(this.camTarget);
  }

  private update(dt: number) {
    // Spawning.
    if (this.mode === "wave" && this.queue.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        const type = this.queue.shift()!;
        this.spawn(type);
        this.spawnT = Math.max(0.35, 0.95 - this.wave * 0.02) * (type === "wolf" ? 0.6 : type === "orc" ? 1.4 : 1);
      }
    }
    this.updateEnemies(dt);
    if (this.mode !== "wave" && this.mode !== "build") return;
    this.updateTowers(dt);
    this.updateShots(dt);
    this.updateBits(dt);
    if (this.castleShake > 0) {
      this.castleShake -= dt;
      this.castle.position.x = tileToWorld(24, 11).x + 2 + (this.castleShake > 0 ? rand(-0.4, 0.4) : 0);
    }
    // The wave is over when every goblin is gone.
    if (this.mode === "wave" && !this.queue.length && !this.enemies.length) {
      const bonus = 20 + this.wave * 3;
      this.gold += bonus;
      if (this.wave > this.best) {
        this.best = this.wave;
        try { localStorage.setItem(BEST_KEY, String(this.best)); } catch { /* ignore */ }
      }
      this.toast(`🎉 Wave ${this.wave} beaten! +${bonus} 💰 bonus`, 3);
      this.sound("win");
      this.wave++;
      this.enterBuild();
    }
  }
  private updateEnemies(dt: number) {
    const camQ = this.camera.quaternion;
    for (const e of [...this.enemies]) {
      e.slowT -= dt;
      if (e.slowT <= 0) e.slowK = 1;
      e.ice.visible = e.slowT > 0;
      e.d += e.speed * e.slowK * dt;
      if (e.d >= this.pathLen) { this.leak(e); if (this.mode === "over") return; continue; }
      e.bob += dt * e.speed * e.slowK;
      this.posAt(e.d, e.pos);
      const def = ENEMIES[e.type];
      if (def.fly) e.pos.y = 5 + Math.sin(e.bob * 0.8) * 0.6;
      e.g.position.copy(e.pos);
      if (!def.fly) e.g.position.y = Math.abs(Math.sin(e.bob * 1.6)) * 0.3;
      const dir = this.dirAt(e.d);
      e.g.rotation.y = Math.atan2(dir.x, dir.z);
      e.g.rotation.z = def.fly ? 0 : Math.sin(e.bob * 1.6) * 0.08;
      for (const [i, w] of e.wings.entries()) w.rotation.z = Math.sin(e.bob * 4) * 0.7 * (i ? -1 : 1);
      e.bar.visible = e.hp < e.max;
      if (e.bar.visible) {
        e.bar.position.copy(e.pos).setY(e.pos.y + def.height + (def.fly ? 0 : 0.6));
        e.bar.quaternion.copy(camQ);
        e.barFg.scale.x = Math.max(0.01, e.hp / e.max);
      }
    }
  }
  private updateTowers(dt: number) {
    for (const t of this.towers) {
      const st = stats(t.def, t.lvl);
      t.cd -= dt;
      if (t.def.id === "ice") t.head.rotation.y += dt;
      // Aim at the goblin closest to the castle.
      let target: Enemy | null = null;
      for (const e of this.enemies) {
        if (ENEMIES[e.type].fly && !t.def.air) continue;
        if (Math.hypot(e.pos.x - t.pos.x, e.pos.z - t.pos.z) > st.range) continue;
        if (!target || e.d > target.d) target = e;
      }
      if (!target) continue;
      if (t.def.id === "archer" || t.def.id === "cannon") {
        const want = Math.atan2(target.pos.x - t.pos.x, target.pos.z - t.pos.z);
        let diff = want - t.head.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        t.head.rotation.y += diff * Math.min(1, dt * 12);
      }
      if (t.cd > 0) continue;
      t.cd = st.rate;
      const top = t.pos.clone().setY(t.def.id === "zap" ? 5.6 : t.def.id === "ice" ? 4.3 : 3.6);
      if (t.def.id === "zap") {
        // Lightning jumps from goblin to goblin.
        const hit: Enemy[] = [target];
        let from = top, cur = target;
        for (let i = 0; i < st.chain; i++) {
          const to = this.hitAt(cur);
          this.zapLine(from, to);
          for (let j = 0; j < 3; j++) this.bit(to.clone(), ZAP_MAT, 0.25, new THREE.Vector3(rand(-6, 6), rand(0, 6), rand(-6, 6)), 0.3, -1);
          this.damage(cur, st.dmg * (1 - i * 0.12));
          from = to;
          let next: Enemy | null = null, nd = 8;
          for (const e of this.enemies) {
            if (hit.includes(e)) continue;
            const d = e.pos.distanceTo(cur.pos);
            if (d < nd) { nd = d; next = e; }
          }
          if (!next) break;
          hit.push(next);
          cur = next;
        }
        this.sound("zap");
        continue;
      }
      const kind = t.def.id;
      const m = new THREE.Mesh(BIT_GEO, kind === "ice" ? ICE_MAT : kind === "cannon" ? new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.6, roughness: 0.3 }) : toon(0x8a5a2a));
      if (kind === "archer") m.scale.set(0.12, 0.12, 0.9);
      else m.scale.setScalar(kind === "cannon" ? 0.55 : 0.4);
      m.position.copy(top);
      this.scene.add(m);
      const to = this.hitAt(target);
      const dur = kind === "cannon" ? Math.max(0.5, top.distanceTo(to) / 22) : 0;
      if (kind === "cannon") for (let i = 0; i < 5; i++) this.bit(top.clone(), BOOM_MATS[2], 0.5, new THREE.Vector3(rand(-2, 2), rand(2, 4), rand(-2, 2)), 0.5, 1.5);
      this.shots.push({ m, kind, target: kind === "cannon" ? null : target, from: top, to, t: 0, dur, dmg: st.dmg, splash: st.splash, slow: st.slow });
      this.sound(kind === "cannon" ? "boom" : kind === "ice" ? "ice" : "arrow");
    }
  }
  private updateShots(dt: number) {
    for (const s of [...this.shots]) {
      let landed = false;
      if (s.kind === "cannon") {
        // Cannonballs fly in an arc and go boom where they land.
        s.t += dt / s.dur;
        const t = Math.min(1, s.t);
        s.m.position.lerpVectors(s.from, s.to, t);
        s.m.position.y += Math.sin(t * Math.PI) * 7;
        landed = s.t >= 1;
      } else {
        if (s.target && !s.target.dead) s.to.copy(this.hitAt(s.target));
        const step = (s.kind === "ice" ? 32 : 50) * dt;
        const d = s.to.clone().sub(s.m.position);
        if (d.length() <= step + 0.4) landed = true;
        else {
          s.m.position.addScaledVector(d.normalize(), step);
          s.m.lookAt(s.to);
        }
      }
      if (!landed) continue;
      this.scene.remove(s.m);
      this.shots.splice(this.shots.indexOf(s), 1);
      if (s.splash > 0) {
        if (s.kind === "cannon") {
          for (let i = 0; i < 14; i++) this.bit(s.to.clone(), pick(BOOM_MATS), rand(0.6, 1.4), new THREE.Vector3(rand(-1, 1), rand(0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(4, 10)), rand(0.3, 0.6), -0.8);
        } else for (let i = 0; i < 10; i++) this.bit(s.to.clone(), ICE_MAT, 0.4, new THREE.Vector3(rand(-8, 8), rand(0, 5), rand(-8, 8)), 0.4, -1);
        for (const e of [...this.enemies]) {
          if (s.kind === "cannon" && ENEMIES[e.type].fly) continue;
          if (Math.hypot(e.pos.x - s.to.x, e.pos.z - s.to.z) > s.splash) continue;
          if (s.kind === "ice") this.freeze(e, s.slow);
          this.damage(e, s.dmg);
        }
      } else if (s.target && !s.target.dead) {
        if (s.kind === "ice") {
          this.freeze(s.target, s.slow);
          for (let i = 0; i < 5; i++) this.bit(s.to.clone(), ICE_MAT, 0.25, new THREE.Vector3(rand(-5, 5), rand(0, 5), rand(-5, 5)), 0.3, -1);
        }
        this.damage(s.target, s.dmg);
      }
    }
    for (const z of [...this.zaps]) {
      z.life -= dt;
      if (z.life <= 0) { this.scene.remove(z.m); this.zaps.splice(this.zaps.indexOf(z), 1); }
    }
  }
  private freeze(e: Enemy, k: number) {
    const boss = e.type === "king";
    e.slowK = Math.min(e.slowK, boss ? Math.max(k, 0.6) : k);
    e.slowT = 2.2;
  }
  private updateBits(dt: number) {
    const keep: Bit[] = [];
    for (const b of this.bits) {
      b.life -= dt;
      if (b.fall) b.vel.y -= 25 * dt;
      b.m.position.addScaledVector(b.vel, dt);
      b.vel.multiplyScalar(1 - dt * 1.5);
      if (b.grow) b.m.scale.multiplyScalar(Math.max(0.2, 1 + b.grow * dt));
      if (b.life <= 0) this.scene.remove(b.m);
      else keep.push(b);
    }
    this.bits = keep;
  }
  private updateHelpers() {
    const playing = (this.mode === "build" || this.mode === "wave") && !this.paused;
    const hl = this.highlight, ring = this.rangeRing;
    hl.visible = false;
    ring.visible = false;
    if (!playing) return;
    if (this.buildType && this.hover) {
      const { tx, tz } = this.hover;
      const p = tileToWorld(tx, tz);
      const ok = this.grid[tz * GW + tx] === 0 && this.gold >= this.buildType.cost;
      hl.visible = true;
      hl.position.set(p.x, 0.1, p.z);
      (hl.material as THREE.MeshBasicMaterial).color.setHex(ok ? 0x5aff5a : 0xff4a4a);
      ring.visible = this.grid[tz * GW + tx] === 0;
      ring.position.set(p.x, 0.15, p.z);
      ring.scale.setScalar(stats(this.buildType, 1).range);
    } else if (this.selected) {
      ring.visible = true;
      ring.position.set(this.selected.pos.x, 0.15, this.selected.pos.z);
      ring.scale.setScalar(stats(this.selected.def, this.selected.lvl).range);
    }
  }
  private updateUi(dt: number) {
    const playing = this.mode === "build" || this.mode === "wave";
    this.ui.top.style.display = this.ui.bar.style.display = playing ? "" : "none";
    if (this.ui.bar.style.display === "") this.ui.bar.style.display = "flex";
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.ui.toast.style.display = "none"; }
    this.flash = Math.max(0, this.flash - dt);
    this.ui.flash.style.opacity = String(Math.min(1, this.flash * 2));
    const w = window.innerWidth, h = window.innerHeight;
    for (const p of [...this.pops]) {
      p.t -= dt;
      const v = p.at.clone().project(this.camera);
      p.el.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
      p.el.style.top = `${(-v.y * 0.5 + 0.5) * h - (0.9 - p.t) * 50}px`;
      p.el.style.opacity = String(Math.min(1, p.t * 3));
      if (p.t <= 0) { p.el.remove(); this.pops.splice(this.pops.indexOf(p), 1); }
    }
    if (!playing) { this.ui.panel.style.display = "none"; return; }
    const d = DIFFS[this.diff];
    const left = this.queue.length + this.enemies.length;
    this.ui.top.innerHTML = `💰 ${this.gold} &nbsp; ❤️ ${this.lives} &nbsp; 🌊 Wave ${this.wave}${this.mode === "wave" ? ` (${left} left)` : ""} &nbsp; <span style="font-size:17px">${d.emoji} ${d.name}</span>`;
    this.ui.towerBtns.forEach((b, i) => {
      const def = TOWERS[i];
      b.style.opacity = this.gold >= def.cost ? "1" : "0.5";
      b.style.border = this.buildType === def ? "4px solid #ffd23a" : "3px solid #fff";
      b.style.transform = this.buildType === def ? "translateY(-6px)" : "";
    });
    const go = this.ui.go;
    const label = this.mode === "build" ? `▶ Start wave ${this.wave}<div style="font-size:12px;font-weight:normal">(Space)</div>` : `⚔️ Wave ${this.wave}<div style="font-size:13px;font-weight:normal">${left} goblins left</div>`;
    if (go.innerHTML !== label) go.innerHTML = label;
    go.style.opacity = this.mode === "build" ? "1" : "0.6";
    go.style.background = this.mode === "build" ? "#d8483a" : "#6a6a7a";
    // The tower info panel.
    const t = this.selected;
    if (!t) { this.ui.panel.style.display = "none"; return; }
    const st = stats(t.def, t.lvl);
    const key = `${t.def.id}-${t.lvl}-${this.gold >= (t.lvl < 3 ? upCost(t.def, t.lvl) : 0)}-${t.tx}-${t.tz}`;
    if (this.ui.panel.dataset.key === key && this.ui.panel.style.display === "block") return;
    this.ui.panel.dataset.key = key;
    const p = this.ui.panel;
    p.style.display = "block";
    p.innerHTML = `<div style="font-size:22px;font-weight:900">${t.def.emoji} ${t.def.name} ${"⭐".repeat(t.lvl)}</div><div style="font-size:14px;opacity:0.85">${t.def.desc}</div>` +
      `💥 Damage: ${Math.round(st.dmg)}<br>🎯 Range: ${Math.round(st.range)}<br>⏱️ Shots: ${(1 / st.rate).toFixed(1)} per second` +
      (t.def.id === "zap" ? `<br>⚡ Zaps ${st.chain} goblins` : "") + (t.def.id === "ice" ? `<br>❄️ Slows to ${Math.round(st.slow * 100)}% speed${st.splash ? " (all around!)" : ""}` : "") +
      (t.def.air ? "<br>🦇 Can hit bats" : "<br>🚫 Can't hit bats");
    const row = this.div({ display: "flex", gap: "6px", marginTop: "10px", flexWrap: "wrap" }, p);
    if (t.lvl < 3) {
      const c = upCost(t.def, t.lvl);
      const b = this.button(`⬆️ Upgrade (U)<div style="font-size:14px">💰 ${c}</div>`, "#3aa84a", row, () => this.upgrade(t));
      Object.assign(b.style, { fontSize: "16px", padding: "6px 10px", opacity: this.gold >= c ? "1" : "0.5" });
    } else this.div({ fontWeight: "900", color: "#ffd23a" }, row, "⭐ MAX LEVEL!");
    const s = this.button(`💰 Sell<div style="font-size:14px">+${Math.floor(t.spent * 0.7)}</div>`, "#d8a03a", row, () => this.sell(t));
    Object.assign(s.style, { fontSize: "16px", padding: "6px 10px" });
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
