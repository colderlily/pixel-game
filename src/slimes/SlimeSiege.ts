// Slime Siege: a tower defense game. Slimes hop along the path to your castle.
// Build towers on the grass to stop them, upgrade them, and survive every wave.

import * as THREE from "three";
import { toon, glow } from "../sprout/look";
import { COLS, MAPS, ROWS, type SlimeMap } from "./maps";

const T = 2; // one tile, in meters
const START_HEARTS = 20;
const HEAL_COST = 40;
const SAVE_KEY = "slime-siege-save";
const FONT = "'Trebuchet MS', system-ui, sans-serif";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const cellX = (c: number) => (c - COLS / 2 + 0.5) * T;
const cellZ = (r: number) => (r - ROWS / 2 + 0.5) * T;

// --- Towers ------------------------------------------------------------------------------------

type TowerKind = "archer" | "cannon" | "frost" | "flame" | "zap";
interface TowerInfo {
  kind: TowerKind; name: string; emoji: string; cost: number; up: [number, number]; what: string;
  dmg: [number, number, number]; rate: [number, number, number]; range: [number, number, number];
}
const TOWERS: TowerInfo[] = [
  { kind: "archer", name: "Archer", emoji: "🏹", cost: 50, up: [40, 80], what: "Fast arrows at one slime", dmg: [2, 3.5, 6], rate: [1.4, 1.8, 2.4], range: [3.2, 3.6, 4.2] },
  { kind: "cannon", name: "Cannon", emoji: "💣", cost: 90, up: [70, 130], what: "Big boom that hits a group", dmg: [5, 9, 16], rate: [0.55, 0.65, 0.8], range: [3, 3.3, 3.8] },
  { kind: "frost", name: "Frost", emoji: "❄️", cost: 70, up: [60, 110], what: "Slows every slime close by", dmg: [0.5, 1, 1.6], rate: [1, 1, 1], range: [2.2, 2.6, 3] },
  { kind: "flame", name: "Flame", emoji: "🔥", cost: 110, up: [90, 160], what: "Burns every slime close by", dmg: [0.8, 1.4, 2.4], rate: [2, 2, 2], range: [1.8, 2.1, 2.5] },
  { kind: "zap", name: "Lightning", emoji: "⚡", cost: 160, up: [120, 200], what: "Zaps jump from slime to slime", dmg: [6, 10, 16], rate: [0.7, 0.85, 1], range: [3.8, 4.3, 5] },
];
const SLOW: [number, number, number] = [0.55, 0.45, 0.35];
const CHAINS: [number, number, number] = [3, 4, 6];

interface Tower { info: TowerInfo; level: number; c: number; r: number; x: number; z: number; g: THREE.Group; head: THREE.Object3D; cool: number; spent: number }

// --- Slimes ------------------------------------------------------------------------------------

type SlimeKind = "green" | "blue" | "red" | "purple" | "mini" | "gold" | "king";
interface SlimeInfo { hp: number; speed: number; coins: number; size: number; color: number; harm: number }
const SLIMES: Record<SlimeKind, SlimeInfo> = {
  green: { hp: 6, speed: 1.6, coins: 3, size: 0.5, color: 0x5ad84a, harm: 1 },
  blue: { hp: 4, speed: 2.8, coins: 3, size: 0.42, color: 0x4aa8ff, harm: 1 },
  red: { hp: 18, speed: 1.2, coins: 6, size: 0.66, color: 0xff4a4a, harm: 2 },
  purple: { hp: 10, speed: 1.6, coins: 4, size: 0.56, color: 0xa84aff, harm: 1 },
  mini: { hp: 3, speed: 2.3, coins: 1, size: 0.3, color: 0xd88aff, harm: 1 },
  gold: { hp: 12, speed: 2.0, coins: 20, size: 0.5, color: 0xffd83a, harm: 1 },
  king: { hp: 400, speed: 0.7, coins: 100, size: 1.3, color: 0x3ae8a8, harm: 10 },
};
interface Slime {
  kind: SlimeKind; hp: number; max: number; d: number; route: number; speed: number; g: THREE.Group; body: THREE.Mesh; bar: THREE.Mesh; barBack: THREE.Mesh;
  slowT: number; slowBy: number; hop: number; dead: boolean; hitT: number;
}
interface Shot { m: THREE.Mesh; x: number; y: number; z: number; target?: Slime; tx: number; tz: number; speed: number; dmg: number; splash: number; t: number; from: [number, number] }
interface Fx { m: THREE.Object3D; t: number; life: number; kind: "ring" | "line" | "puff" | "boom"; vx?: number; vy?: number; vz?: number; grow?: number }
interface Save { stars: number[] }

// --- Little models -----------------------------------------------------------------------------

function box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function ball(r: number, color: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function cyl(rt: number, rb: number, h: number, color: number, x = 0, y = 0, z = 0, seg = 12): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function cone(r: number, h: number, color: number, x = 0, y = 0, z = 0, seg = 10): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

const LEVEL_TRIM = [0xc8a86a, 0xc8c8d8, 0xffd83a];

function buildTower(info: TowerInfo, level: number): { g: THREE.Group; head: THREE.Group } {
  const g = new THREE.Group();
  const trim = LEVEL_TRIM[level - 1];
  const h = 0.9 + level * 0.25;
  g.add(cyl(0.8, 0.9, 0.3, 0x8a8a9a, 0, 0.15, 0, 8));
  g.add(cyl(0.6, 0.7, h, 0xb8b0a0, 0, 0.3 + h / 2, 0, 8));
  g.add(cyl(0.72, 0.72, 0.18, trim, 0, 0.3 + h, 0, 8));
  for (let i = 0; i < level; i++) g.add(ball(0.09, 0xffd83a, Math.sin(i * 0.7 - 0.7) * 0.66, 0.5, Math.cos(i * 0.7 - 0.7) * 0.66));
  const head = new THREE.Group();
  head.position.y = 0.4 + h;
  g.add(head);
  if (info.kind === "archer") {
    head.add(box(0.9, 0.5, 0.9, 0x8a5a32, 0, 0.25, 0));
    head.add(cone(0.75, 0.6, 0x3a8a3a, 0, 0.8, 0, 4));
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 12, Math.PI), toon(0x5a3a1a));
    bow.position.set(0, 0.3, 0.55);
    bow.rotation.set(0, 0, Math.PI / 2);
    head.add(bow);
  } else if (info.kind === "cannon") {
    head.add(ball(0.45, 0x4a4a55, 0, 0.3, 0));
    const barrel = cyl(0.18, 0.24, 0.9, 0x2a2a33, 0, 0.4, 0.45);
    barrel.rotation.x = Math.PI / 2.4;
    head.add(barrel);
  } else if (info.kind === "frost") {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), toon(0x9ae8ff, { emissive: 0x2a6a8a }));
    gem.position.y = 0.6;
    gem.scale.y = 1.4;
    head.add(gem);
  } else if (info.kind === "flame") {
    head.add(cyl(0.45, 0.3, 0.4, 0x5a3a3a, 0, 0.2, 0, 8));
    const fire = cone(0.32, 0.7, 0xff8a2a, 0, 0.7, 0);
    (fire.material as THREE.MeshToonMaterial) = toon(0xff8a2a, { emissive: 0xc83a0a });
    head.add(fire);
  } else {
    head.add(cyl(0.1, 0.1, 0.9, 0xc8c8d8, 0, 0.45, 0));
    const orb = ball(0.3, 0xfff07a, 0, 1.0, 0);
    orb.material = toon(0xfff07a, { emissive: 0x8a7a1a });
    head.add(orb);
  }
  return { g, head };
}

function buildSlime(kind: SlimeKind): { g: THREE.Group; body: THREE.Mesh; bar: THREE.Mesh; barBack: THREE.Mesh } {
  const info = SLIMES[kind];
  const s = info.size;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(s, 18, 14), toon(info.color, { transparent: true, opacity: 0.92 }));
  body.castShadow = true;
  g.add(body);
  // Eyes on the front (+z).
  for (const side of [-1, 1]) {
    const eye = ball(s * 0.2, 0xffffff, side * s * 0.35, s * 0.25, s * 0.82);
    eye.add(ball(s * 0.11, 0x1a1a2a, 0, 0, s * 0.12));
    body.add(eye);
  }
  if (kind === "king") {
    const crown = cyl(s * 0.45, s * 0.5, s * 0.35, 0xffd83a, 0, s * 1.05, 0, 8);
    for (let i = 0; i < 5; i++) crown.add(cone(s * 0.1, s * 0.3, 0xffd83a, Math.sin((i / 5) * Math.PI * 2) * s * 0.42, s * 0.3, Math.cos((i / 5) * Math.PI * 2) * s * 0.42, 4));
    body.add(crown);
  }
  if (kind === "gold") body.material = toon(info.color, { emissive: 0x6a5a0a });
  const barBack = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.14), glow(0x2a0a0a));
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.14), glow(0x5aff5a));
  barBack.position.y = bar.position.y = s * 2 + 0.35;
  bar.position.z = 0.01;
  barBack.scale.x = bar.scale.x = Math.max(0.7, s * 1.6);
  g.add(barBack, bar);
  return { g, body, bar, barBack };
}

function buildDeco(kind: SlimeMap["theme"]["deco"], color: number): THREE.Group {
  const g = new THREE.Group();
  const v = rand(0.8, 1.2);
  if (kind === "tree") { g.add(cyl(0.15, 0.2, 0.8, 0x7a5a3a, 0, 0.4, 0)); g.add(ball(0.6 * v, color, 0, 1.1, 0)); }
  else if (kind === "pine") { g.add(cyl(0.12, 0.16, 0.5, 0x6a4a2a, 0, 0.25, 0)); g.add(cone(0.65 * v, 1.0, color, 0, 0.9, 0)); g.add(cone(0.45 * v, 0.8, color, 0, 1.4, 0)); g.add(cone(0.3, 0.3, 0xffffff, 0, 1.8, 0)); }
  else if (kind === "cactus") { g.add(cyl(0.22, 0.22, 1.3 * v, color, 0, 0.65 * v, 0)); g.add(cyl(0.13, 0.13, 0.5, color, 0.35, 0.8, 0)); g.add(cyl(0.13, 0.13, 0.4, color, -0.35, 0.6, 0)); }
  else if (kind === "mushroom") { g.add(cyl(0.14, 0.18, 0.6, 0xfff0d8, 0, 0.3, 0)); const cap = ball(0.5 * v, color, 0, 0.65, 0); cap.scale.y = 0.6; g.add(cap); g.add(ball(0.09, 0xffffff, 0.2, 0.85, 0.2)); g.add(ball(0.08, 0xffffff, -0.2, 0.83, -0.1)); }
  else if (kind === "palm") { const trunk = cyl(0.1, 0.16, 1.6 * v, 0x9a7a4a, 0, 0.8 * v, 0); trunk.rotation.z = 0.15; g.add(trunk); for (let i = 0; i < 5; i++) { const leaf = box(0.9, 0.06, 0.28, color, Math.sin(i * 1.26) * 0.45 + 0.12, 1.6 * v, Math.cos(i * 1.26) * 0.45); leaf.rotation.y = -i * 1.26 + Math.PI / 2; leaf.rotation.z = -0.3; g.add(leaf); } }
  else if (kind === "candy") { g.add(cyl(0.07, 0.07, 1.1, 0xffffff, 0, 0.55, 0)); const pop = cyl(0.45 * v, 0.45 * v, 0.14, color, 0, 1.25, 0, 20); pop.rotation.x = Math.PI / 2; g.add(pop); g.add(cyl(0.25 * v, 0.25 * v, 0.16, 0xffffff, 0, 1.25, 0, 20).rotateX(Math.PI / 2)); }
  else if (kind === "crystal") { for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 * v), toon(color, { emissive: 0x1a4a5a })); c.scale.y = 2; c.position.set(rand(-0.3, 0.3), 0.5, rand(-0.3, 0.3)); c.rotation.z = rand(-0.4, 0.4); g.add(c); } }
  else if (kind === "grave") { g.add(box(0.6, 0.8, 0.18, color, 0, 0.4, 0)); g.add(cyl(0.3, 0.3, 0.18, color, 0, 0.8, 0).rotateX(Math.PI / 2)); }
  else if (kind === "rock") { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 * v), toon(color)); r.position.y = 0.35; r.castShadow = true; g.add(r); g.add(ball(0.12, 0xff6a1a, 0.3, 0.1, 0.3)); }
  else { for (let i = 0; i < 3; i++) g.add(ball(0.4 * v, color, (i - 1) * 0.45, 0.4 + (i === 1 ? 0.2 : 0), 0)); }
  g.rotation.y = rand(0, Math.PI * 2);
  return g;
}

function buildCastle(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(2.6, 1.6, 2.0, 0xc8c0b0, 0, 0.8, 0));
  for (const [x, z] of [[-1.2, -0.9], [1.2, -0.9], [-1.2, 0.9], [1.2, 0.9]]) {
    g.add(cyl(0.38, 0.42, 2.4, 0xd8d0c0, x, 1.2, z, 10));
    g.add(cone(0.5, 0.9, 0x3a6ad8, x, 2.85, z, 10));
  }
  g.add(box(0.8, 1.0, 0.1, 0x6a4a2a, 0, 0.5, 1.02));
  const pole = cyl(0.04, 0.04, 1.2, 0x5a5a5a, 0, 2.2, 0);
  g.add(pole);
  g.add(box(0.6, 0.35, 0.04, 0xff3a3a, 0.3, 2.6, 0));
  return g;
}

function buildCave(): THREE.Group {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4), toon(0x6a6a72));
  rock.position.y = 0.6;
  rock.scale.set(1.2, 0.9, 1);
  g.add(rock);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), glow(0x0a0a10));
  hole.position.set(0, 0.6, 1.2);
  g.add(hole);
  return g;
}

// --- The game ------------------------------------------------------------------------------------

export class SlimeSiege {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  private world = new THREE.Group();
  private sun = new THREE.DirectionalLight(0xffffff, 2.2);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1.4);
  private raycaster = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private map: SlimeMap = MAPS[0];
  private mapIndex = 0;
  /** Every way to the castle: the main path first, then the extra ones that join it. */
  private routes: { pts: { x: number; z: number }[]; len: number }[] = [];
  private get path() { return this.routes[0].pts; }
  private blocked: boolean[][] = [];
  private towers: Tower[] = [];
  private slimes: Slime[] = [];
  private shots: Shot[] = [];
  private fx: Fx[] = [];
  private cursor: THREE.Mesh;
  private rangeRing: THREE.Mesh;

  private hearts = START_HEARTS;
  private coins = 0;
  private wave = 0;
  private spawnQueue: { kind: SlimeKind; at: number }[] = [];
  private waveTime = 0;
  private waveRunning = false;
  private speed = 1;
  private state: "menu" | "play" | "pause" | "over" = "menu";
  private selected?: { c: number; r: number };
  private hover?: { c: number; r: number };
  private last = performance.now();
  private save: Save;
  private audio?: AudioContext;
  private ui: Record<string, HTMLDivElement> = {};
  private toastT = 0;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh", touchAction: "none" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";

    this.sun.position.set(-14, 30, 16);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -20, near: 1, far: 80 });
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun, this.hemi, this.world);

    this.cursor = new THREE.Mesh(new THREE.PlaneGeometry(T * 0.96, T * 0.96), glow(0xffffff, 0.35));
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.position.y = 0.06;
    this.scene.add(this.cursor);
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), glow(0xffffff, 0.7));
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.08;
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);

    this.save = this.loadSave();
    this.buildHud();
    this.bindInput();
    this.loadMap(0);
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- Saving ---------------------------------------------------------------------------------

  private loadSave(): Save {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (s && Array.isArray(s.stars)) return { stars: MAPS.map((_, i) => Number(s.stars[i]) || 0) };
    } catch { /* a broken save starts fresh */ }
    return { stars: MAPS.map(() => 0) };
  }
  private store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* no saving here */ } }
  private unlocked(i: number) { return i === 0 || this.save.stars[i - 1] > 0; }

  // --- Building a map ---------------------------------------------------------------------------

  private loadMap(i: number) {
    this.mapIndex = i;
    this.map = MAPS[i];
    const th = this.map.theme;
    this.world.clear();
    this.towers = [];
    this.slimes = [];
    for (const s of this.shots) s.m.removeFromParent();
    this.shots = [];
    for (const f of this.fx) f.m.removeFromParent();
    this.fx = [];
    this.spawnQueue = [];
    this.waveRunning = false;
    this.wave = 0;
    this.hearts = START_HEARTS;
    this.coins = 200;
    this.fixes = 0;
    this.fixedThisBreak = false;
    this.speed = 1;
    this.selected = undefined;
    this.scene.background = new THREE.Color(th.sky);
    this.scene.fog = new THREE.Fog(th.sky, 50, 120);

    // The ground: a checkerboard of grass, on a big island block.
    const base = box(COLS * T + 4, 3, ROWS * T + 4, th.edge, 0, -1.55, 0);
    base.castShadow = false;
    this.world.add(base);
    const tile = new THREE.PlaneGeometry(T, T);
    this.blocked = Array.from({ length: COLS }, () => Array(ROWS).fill(false));
    // The path: every tile between each pair of corners.
    const pathCells = new Set<string>();
    const cs = this.map.corners;
    const routeCorners = [cs, ...this.map.extra.map((ex) => this.joinRoute(ex, cs))];
    for (const rc of routeCorners) for (let k = 0; k + 1 < rc.length; k++) {
      const cs = rc;
      const [c0, r0] = cs[k], [c1, r1] = cs[k + 1];
      const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0));
      for (let s = 0; s <= n; s++) {
        const c = c0 + Math.sign(c1 - c0) * s, r = r0 + Math.sign(r1 - r0) * s;
        pathCells.add(`${c},${r}`);
      }
    }
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const onPath = pathCells.has(`${c},${r}`);
        const m = new THREE.Mesh(tile, toon(onPath ? th.path : (c + r) % 2 ? th.grass : th.grass2));
        m.rotation.x = -Math.PI / 2;
        m.position.set(cellX(c), onPath ? 0.01 : 0.03, cellZ(r));
        m.receiveShadow = true;
        this.world.add(m);
        if (onPath) {
          this.blocked[c][r] = true;
          // A few pebbles on the path.
          if (Math.random() < 0.4) {
            const p = ball(0.08, th.edge, cellX(c) + rand(-0.7, 0.7), 0.03, cellZ(r) + rand(-0.7, 0.7));
            p.scale.y = 0.5;
            this.world.add(p);
          }
        }
      }
    }
    // Trees and things on some grass tiles (you can't build there).
    for (let k = 0; k < 14; k++) {
      const c = Math.floor(Math.random() * COLS), r = Math.floor(Math.random() * ROWS);
      if (this.blocked[c][r]) continue;
      this.blocked[c][r] = true;
      const d = buildDeco(th.deco, th.decoColor);
      d.position.set(cellX(c), 0, cellZ(r));
      this.world.add(d);
    }
    this.routes = routeCorners.map((rc) => {
      const pts = rc.map(([c, r]) => ({ x: cellX(c), z: cellZ(r) }));
      let len = 0;
      for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
      // A slime cave at the start of every path.
      const cave = buildCave();
      const p0 = pts[0], p1 = pts[1];
      cave.position.set(p0.x - Math.sign(p1.x - p0.x) * 1.2, 0, p0.z - Math.sign(p1.z - p0.z) * 1.2);
      cave.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      this.world.add(cave);
      return { pts, len };
    });
    // Decorations around the edge of the island.
    for (let k = 0; k < 30; k++) {
      const side = Math.floor(Math.random() * 4);
      const x = side < 2 ? rand(-COLS, COLS) : (side === 2 ? -1 : 1) * (COLS + 1.2);
      const z = side >= 2 ? rand(-ROWS, ROWS) : (side === 0 ? -1 : 1) * (ROWS + 1.2);
      const d = buildDeco(th.deco, th.decoColor);
      d.position.set(x, 0, z);
      d.scale.setScalar(0.8);
      if (!this.nearPathPoint(x, z, 2.5)) this.world.add(d);
    }
    // The path the slimes walk, in meters.
    const end = this.path[this.path.length - 1], prev = this.path[this.path.length - 2];
    const castle = buildCastle();
    castle.position.set(end.x, 0, end.z);
    castle.rotation.y = Math.atan2(prev.x - end.x, prev.z - end.z);
    this.world.add(castle);
    if (th.snow) for (let k = 0; k < 60; k++) this.world.add(ball(0.05, 0xffffff, rand(-COLS, COLS), rand(0.05, 0.1), rand(-ROWS, ROWS)));
    this.updateHud();
  }

  /** An extra path, followed by the rest of the main path from where it joins. */
  private joinRoute(extra: [number, number][], main: [number, number][]): [number, number][] {
    const [jc, jr] = extra[extra.length - 1];
    for (let k = 0; k + 1 < main.length; k++) {
      const [c0, r0] = main[k], [c1, r1] = main[k + 1];
      const onSeg = (c0 === c1 && jc === c0 && jr >= Math.min(r0, r1) && jr <= Math.max(r0, r1)) || (r0 === r1 && jr === r0 && jc >= Math.min(c0, c1) && jc <= Math.max(c0, c1));
      if (!onSeg) continue;
      const rest = main.slice(k + 1);
      if (rest.length && rest[0][0] === jc && rest[0][1] === jr) rest.shift();
      return [...extra, ...rest];
    }
    return [...extra, main[main.length - 1]];
  }

  private nearPathPoint(x: number, z: number, r: number) {
    if (!this.routes.length) return false;
    for (const route of this.routes) for (let k = 1; k < route.pts.length; k++) {
      const a = route.pts[k - 1], b = route.pts[k];
      const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / L, 0, 1);
      if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < r) return true;
    }
    return false;
  }

  /** Where a slime is after walking `d` meters down the path. */
  private along(d: number, route = 0): { x: number; z: number; dir: number } {
    let left = d;
    const pts = this.routes[route].pts;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 0.001;
      if (left <= L || k === pts.length - 1) {
        const t = clamp(left / L, 0, 1);
        return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dir: Math.atan2(b.x - a.x, b.z - a.z) };
      }
      left -= L;
    }
    return { x: 0, z: 0, dir: 0 };
  }

  // --- Waves --------------------------------------------------------------------------------------

  private makeWave(w: number): SlimeKind[] {
    const m = this.mapIndex;
    const out: SlimeKind[] = [];
    const count = 6 + w * 2 + m;
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      let k: SlimeKind = "green";
      if (w >= 2 && roll < 0.25) k = "blue";
      else if (w >= 3 && roll < 0.42) k = "red";
      else if ((w >= 5 || m >= 3) && roll < 0.55) k = "purple";
      else if (roll > 0.96) k = "gold";
      out.push(k);
    }
    // Big waves end with a pack of red slimes.
    if (w % 4 === 3) for (let i = 0; i < 3 + m; i++) out.push("red");
    // The last wave of the last map: the King Slime!
    if (m === MAPS.length - 1 && w === this.map.waves - 1) out.push("king");
    else if (w === this.map.waves - 1 && m >= 4) out.push("king");
    return out;
  }

  private startWave() {
    if (this.waveRunning || this.wave >= this.map.waves || this.state !== "play") return;
    // Sending the wave early (before the last one is gone) gives bonus coins.
    if (this.slimes.length > 0) { this.coins += 10; this.floatToast("Early wave: +10 🪙"); }
    const kinds = this.makeWave(this.wave);
    const gap = Math.max(0.35, 1.0 - this.wave * 0.04);
    this.spawnQueue = kinds.map((kind, i) => ({ kind, at: i * gap }));
    this.waveTime = 0;
    this.waveRunning = true;
    this.wave++;
    this.fixedThisBreak = false;
    this.beep(300, 600, 0.3, "square", 0.04);
    if (kinds.includes("king")) this.toast("👑 THE KING SLIME IS COMING! 👑", 3);
    else this.toast(`🟢 Wave ${this.wave} of ${this.map.waves}!`, 1.6);
    this.updateHud();
  }

  private spawn(kind: SlimeKind, d = 0, route = Math.floor(Math.random() * this.routes.length)) {
    const info = SLIMES[kind];
    const scale = (1 + (this.wave - 1) * 0.3) * (1 + this.mapIndex * 0.3);
    const hp = kind === "king" ? info.hp * (1 + this.mapIndex * 0.15) : info.hp * scale;
    const { g, body, bar, barBack } = buildSlime(kind);
    this.world.add(g);
    const s: Slime = { kind, hp, max: hp, d, route, speed: info.speed * T * 0.5, g, body, bar, barBack, slowT: 0, slowBy: 1, hop: Math.random() * 6, dead: false, hitT: 0 };
    this.slimes.push(s);
    this.placeSlime(s);
  }

  private placeSlime(s: Slime) {
    const p = this.along(s.d, s.route);
    const size = SLIMES[s.kind].size;
    const h = Math.abs(Math.sin(s.hop)) * size * 0.6;
    s.g.position.set(p.x, size + h, p.z);
    s.body.rotation.y = p.dir;
    const squash = 1 - Math.abs(Math.cos(s.hop)) * 0.18;
    s.body.scale.set(1 / squash, squash, 1 / squash);
    s.bar.scale.x = s.barBack.scale.x * clamp(s.hp / s.max, 0, 1);
    s.bar.position.x = -(s.barBack.scale.x - s.bar.scale.x) / 2;
    s.bar.visible = s.barBack.visible = s.hp < s.max;
    s.bar.quaternion.copy(this.camera.quaternion);
    s.barBack.quaternion.copy(this.camera.quaternion);
    const body = s.body.material as THREE.MeshToonMaterial;
    body.emissive.setHex(s.hitT > 0 ? 0xffffff : s.slowT > 0 ? 0x2a5a8a : s.kind === "gold" ? 0x6a5a0a : 0x000000);
  }

  private hurt(s: Slime, dmg: number) {
    if (s.dead) return;
    s.hp -= dmg;
    s.hitT = 0.08;
    if (s.hp <= 0) this.kill(s);
  }

  private kill(s: Slime) {
    s.dead = true;
    const info = SLIMES[s.kind];
    this.coins += info.coins;
    const pos = s.g.position;
    this.splat(pos.x, pos.z, info.color, s.kind === "king" ? 30 : 8);
    this.beep(s.kind === "gold" ? 900 : 500, 200, 0.15, "sine", 0.05);
    if (s.kind === "gold") this.floatToast(`Gold slime! +${info.coins} 🪙`);
    // Purple slimes split in two!
    if (s.kind === "purple") { this.spawn("mini", s.d + 0.3, s.route); this.spawn("mini", Math.max(0, s.d - 0.3), s.route); }
    if (s.kind === "king") { for (let i = 0; i < 6; i++) this.spawn("mini", Math.max(0, s.d - i * 0.4), s.route); this.toast("👑 You beat the King Slime! 👑", 3); }
    s.g.removeFromParent();
    this.updateHud();
  }

  // --- Towers ------------------------------------------------------------------------------------

  private towerAt(c: number, r: number) { return this.towers.find((t) => t.c === c && t.r === r); }

  private build(info: TowerInfo) {
    const sel = this.selected;
    if (!sel || this.blocked[sel.c][sel.r] || this.towerAt(sel.c, sel.r)) return;
    if (this.coins < info.cost) { this.toast("Not enough coins! 🪙", 1.4); return; }
    this.coins -= info.cost;
    const { g, head } = buildTower(info, 1);
    const x = cellX(sel.c), z = cellZ(sel.r);
    g.position.set(x, 0, z);
    this.world.add(g);
    this.towers.push({ info, level: 1, c: sel.c, r: sel.r, x, z, g, head, cool: 0.2, spent: info.cost });
    this.beep(200, 400, 0.15, "square", 0.04);
    this.puff(x, z, 0xffffff, 8);
    this.updateHud();
    this.showPanel();
  }

  private upgrade(t: Tower) {
    if (t.level >= 3) return;
    const cost = t.info.up[t.level - 1];
    if (this.coins < cost) { this.toast("Not enough coins! 🪙", 1.4); return; }
    this.coins -= cost;
    t.spent += cost;
    t.level++;
    t.g.removeFromParent();
    const { g, head } = buildTower(t.info, t.level);
    g.position.set(t.x, 0, t.z);
    this.world.add(g);
    t.g = g;
    t.head = head;
    this.jingle([523, 659, 784], 0.08);
    this.puff(t.x, t.z, 0xffd83a, 12);
    this.updateHud();
    this.showPanel();
  }

  private sell(t: Tower) {
    const back = Math.floor(t.spent * 0.7);
    this.coins += back;
    t.g.removeFromParent();
    this.towers = this.towers.filter((o) => o !== t);
    this.puff(t.x, t.z, 0xc8c8c8, 8);
    this.floatToast(`Sold for ${back} 🪙`);
    this.updateHud();
    this.showPanel();
  }

  private inRange(t: Tower, range: number): Slime[] {
    const R = range * T;
    return this.slimes.filter((s) => !s.dead && Math.hypot(s.g.position.x - t.x, s.g.position.z - t.z) <= R);
  }

  private updateTower(t: Tower, dt: number) {
    t.cool -= dt;
    const L = t.level - 1, info = t.info;
    const near = this.inRange(t, info.range[L]);
    if (!near.length) return;
    // Aim at the slime that is furthest along the path.
    near.sort((a, b) => (this.routes[a.route].len - a.d) - (this.routes[b.route].len - b.d));
    const first = near[0];
    if (info.kind !== "frost" && info.kind !== "flame") t.head.rotation.y = Math.atan2(first.g.position.x - t.x, first.g.position.z - t.z);
    if (t.cool > 0) return;
    t.cool = 1 / info.rate[L];
    const top = 1.4 + t.level * 0.25;
    if (info.kind === "archer") {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.5), toon(0x5a3a1a));
      this.scene.add(m);
      this.shots.push({ m, x: t.x, y: top, z: t.z, target: first, tx: 0, tz: 0, speed: 22, dmg: info.dmg[L], splash: 0, t: 0, from: [t.x, t.z] });
      this.beep(900, 600, 0.06, "triangle", 0.025);
    } else if (info.kind === "cannon") {
      const m = ball(0.18, 0x2a2a2a);
      this.scene.add(m);
      // Aim a little ahead of the slime.
      const ahead = this.along(first.d + first.speed * first.slowBy * 0.5, first.route);
      this.shots.push({ m, x: t.x, y: top, z: t.z, tx: ahead.x, tz: ahead.z, speed: 10, dmg: info.dmg[L], splash: 1.1 * T, t: 0, from: [t.x, t.z] });
      this.beep(150, 60, 0.2, "sawtooth", 0.05);
    } else if (info.kind === "frost") {
      for (const s of near) { this.hurt(s, info.dmg[L]); s.slowT = 2; s.slowBy = Math.min(s.slowBy, SLOW[L]); }
      this.ring(t.x, t.z, info.range[L] * T, 0x9ae8ff);
      this.beep(1200, 1600, 0.12, "sine", 0.02);
    } else if (info.kind === "flame") {
      for (const s of near) this.hurt(s, info.dmg[L]);
      for (let i = 0; i < 6; i++) {
        const target = near[i % near.length].g.position;
        const m = ball(0.15, i % 2 ? 0xff8a2a : 0xffd83a);
        m.material = glow(i % 2 ? 0xff8a2a : 0xffd83a, 0.9);
        m.position.set(t.x, top, t.z);
        this.scene.add(m);
        const k = 2.5;
        this.fx.push({ m, t: 0, life: 0.35, kind: "puff", vx: (target.x - t.x) * k + rand(-1, 1), vy: rand(-1, 1), vz: (target.z - t.z) * k + rand(-1, 1) });
      }
    } else {
      // Lightning jumps from slime to slime.
      let from = new THREE.Vector3(t.x, top + 0.6, t.z);
      let cur: Slime | undefined = first;
      const hit = new Set<Slime>();
      for (let n = 0; n < CHAINS[L] && cur; n++) {
        hit.add(cur);
        this.hurt(cur, info.dmg[L] * (n === 0 ? 1 : 0.7));
        const to: THREE.Vector3 = cur.g.position.clone();
        this.bolt(from, to);
        from = to;
        const here: THREE.Vector3 = to;
        cur = this.slimes.filter((s) => !s.dead && !hit.has(s) && s.g.position.distanceTo(here) < 2.5 * T).sort((a, b) => a.g.position.distanceTo(here) - b.g.position.distanceTo(here))[0];
      }
      this.beep(1600, 200, 0.15, "sawtooth", 0.03);
    }
  }

  private updateShots(dt: number) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.t += dt;
      if (s.target) {
        // Arrows chase their slime.
        if (s.target.dead) { s.m.removeFromParent(); this.shots.splice(i, 1); continue; }
        const p = s.target.g.position;
        const dx = p.x - s.x, dy = p.y - s.y, dz = p.z - s.z, d = Math.hypot(dx, dy, dz);
        if (d < 0.4) { this.hurt(s.target, s.dmg); s.m.removeFromParent(); this.shots.splice(i, 1); continue; }
        s.x += (dx / d) * s.speed * dt; s.y += (dy / d) * s.speed * dt; s.z += (dz / d) * s.speed * dt;
        s.m.position.set(s.x, s.y, s.z);
        s.m.lookAt(p);
      } else {
        // Cannonballs fly in an arc.
        const D = Math.hypot(s.tx - s.from[0], s.tz - s.from[1]);
        const dur = Math.max(0.3, D / s.speed);
        const k = Math.min(1, s.t / dur);
        s.m.position.set(s.from[0] + (s.tx - s.from[0]) * k, s.y * (1 - k) + Math.sin(k * Math.PI) * 2.5 + 0.2, s.from[1] + (s.tz - s.from[1]) * k);
        if (k >= 1) {
          for (const sl of this.slimes) if (!sl.dead && Math.hypot(sl.g.position.x - s.tx, sl.g.position.z - s.tz) < s.splash) this.hurt(sl, s.dmg);
          this.boom(s.tx, s.tz);
          s.m.removeFromParent();
          this.shots.splice(i, 1);
        }
      }
    }
  }

  // --- Effects -------------------------------------------------------------------------------------

  private ring(x: number, z: number, r: number, color: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), glow(color, 0.7));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.15, z);
    this.scene.add(m);
    this.fx.push({ m, t: 0, life: 0.4, kind: "ring", grow: r });
  }
  private bolt(a: THREE.Vector3, b: THREE.Vector3) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const p = a.clone().lerp(b, i / 6);
      if (i > 0 && i < 6) p.add(new THREE.Vector3(rand(-0.3, 0.3), rand(-0.3, 0.3), rand(-0.3, 0.3)));
      pts.push(p);
    }
    const m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xfff07a }));
    this.scene.add(m);
    this.fx.push({ m, t: 0, life: 0.15, kind: "line" });
  }
  private boom(x: number, z: number) {
    const m = ball(0.5, 0xffa83a);
    m.material = glow(0xffa83a, 0.8);
    m.position.set(x, 0.4, z);
    this.scene.add(m);
    this.fx.push({ m, t: 0, life: 0.3, kind: "boom", grow: 2.2 });
    this.beep(120, 40, 0.25, "sawtooth", 0.05);
  }
  private puff(x: number, z: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const m = ball(0.12, color);
      m.material = glow(color, 0.85);
      m.position.set(x, 0.5, z);
      this.scene.add(m);
      this.fx.push({ m, t: 0, life: 0.5, kind: "puff", vx: rand(-2, 2), vy: rand(1, 4), vz: rand(-2, 2) });
    }
  }
  private splat(x: number, z: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const m = ball(0.14, color);
      m.position.set(x, 0.5, z);
      this.scene.add(m);
      this.fx.push({ m, t: 0, life: 0.6, kind: "puff", vx: rand(-3, 3), vy: rand(2, 6), vz: rand(-3, 3) });
    }
  }
  private updateFx(dt: number) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { f.m.removeFromParent(); this.fx.splice(i, 1); continue; }
      if (f.kind === "ring" || f.kind === "boom") {
        f.m.scale.setScalar(0.2 + (f.grow ?? 1) * k);
        ((f.m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
      } else if (f.kind === "puff") {
        f.vy! -= 12 * dt;
        f.m.position.x += f.vx! * dt; f.m.position.y = Math.max(0.05, f.m.position.y + f.vy! * dt); f.m.position.z += f.vz! * dt;
        f.m.scale.setScalar(1 - k * 0.7);
      }
    }
  }

  // --- Main loop -----------------------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.state === "play") {
      const steps = this.speed;
      for (let i = 0; i < steps; i++) this.update(real);
    }
    if (this.toastT > 0) { this.toastT -= real; if (this.toastT <= 0) this.ui.toast.style.opacity = "0"; }
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    // Spawn the slimes of this wave.
    if (this.waveRunning) {
      this.waveTime += dt;
      while (this.spawnQueue.length && this.spawnQueue[0].at <= this.waveTime) this.spawn(this.spawnQueue.shift()!.kind);
      if (!this.spawnQueue.length) this.waveRunning = false;
    }
    for (const s of this.slimes) {
      if (s.dead) continue;
      if (s.slowT > 0) { s.slowT -= dt; if (s.slowT <= 0) s.slowBy = 1; }
      if (s.hitT > 0) s.hitT -= dt;
      const v = s.speed * s.slowBy;
      s.d += v * dt;
      s.hop += dt * (5 + v);
      if (s.d >= this.routes[s.route].len) {
        s.dead = true;
        s.g.removeFromParent();
        this.hearts -= SLIMES[s.kind].harm;
        this.beep(200, 80, 0.3, "square", 0.05);
        this.toast(`💔 A slime got into your castle! ${Math.max(0, this.hearts)} hearts left`, 1.5);
        if (this.hearts <= 0) { this.lose(); return; }
        continue;
      }
      this.placeSlime(s);
    }
    for (const t of this.towers) this.updateTower(t, dt);
    this.updateShots(dt);
    this.updateFx(dt);
    const before = this.slimes.length;
    this.slimes = this.slimes.filter((s) => !s.dead);
    if (before !== this.slimes.length) this.updateHud();
    // A wave is over once every slime is gone.
    if (!this.waveRunning && this.slimes.length === 0 && this.wave > 0 && this.waveDone !== this.wave) {
      this.waveDone = this.wave;
      if (this.wave >= this.map.waves) { this.win(); return; }
      const bonus = 20 + this.wave * 5;
      this.coins += bonus;
      this.toast(`✅ Wave ${this.wave} cleared! +${bonus} 🪙`, 2);
      this.updateHud();
    }
  }
  private waveDone = 0;

  // --- Winning and losing ---------------------------------------------------------------------

  private win() {
    this.state = "over";
    const stars = this.hearts >= 15 ? 3 : this.hearts >= 8 ? 2 : 1;
    const first = this.save.stars[this.mapIndex] === 0;
    this.save.stars[this.mapIndex] = Math.max(this.save.stars[this.mapIndex], stars);
    this.store();
    this.jingle([523, 659, 784, 1047, 1319], 0.12);
    const last = this.mapIndex === MAPS.length - 1;
    this.menu(`<div style="font-size:54px">🏰 ${last ? "You saved the kingdom!" : "Castle saved!"}</div>
      <div>${this.map.emoji} ${this.map.name}</div>
      <div style="font-size:44px">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>
      <div>❤️ ${this.hearts} hearts left</div>
      ${first && !last ? `<div style="color:#ffe07a">New map unlocked: ${MAPS[this.mapIndex + 1].emoji} ${MAPS[this.mapIndex + 1].name}!</div>` : ""}
      ${last && first ? `<div style="max-width:600px">The King Slime is beaten and the slimes bounced away for good. Everyone in the kingdom throws you a party! 🎉</div>` : ""}`, [
      ...(last ? [] : ([["▶ Next map", "#2a8a4a", () => this.startMap(this.mapIndex + 1)]] as [string, string, () => void][])),
      ["🔁 Play again", "#2a6ad8", () => this.startMap(this.mapIndex)],
      ["🗺️ Pick a map", "#6a4ab8", () => this.showMaps()],
    ]);
  }

  private lose() {
    this.state = "over";
    this.beep(400, 80, 0.8, "sawtooth", 0.05);
    this.menu(`<div style="font-size:54px">💥 The slimes got in!</div><div>${this.map.emoji} ${this.map.name} · you made it to wave ${this.wave} of ${this.map.waves}</div>
      <div style="font-size:18px;max-width:560px">Tip: build towers at the corners of the path, so they can shoot the slimes for longer. Frost towers slow slimes down for your other towers!</div>`, [
      ["🔁 Try again", "#2a8a4a", () => this.startMap(this.mapIndex)],
      ["🗺️ Pick a map", "#6a4ab8", () => this.showMaps()],
    ]);
  }

  // --- Input -------------------------------------------------------------------------------------

  private bindInput() {
    const canvas = this.renderer.domElement;
    const cellAt = (e: PointerEvent): { c: number; r: number } | undefined => {
      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(this.ground, hit)) return undefined;
      const c = Math.floor(hit.x / T + COLS / 2), r = Math.floor(hit.z / T + ROWS / 2);
      return c >= 0 && c < COLS && r >= 0 && r < ROWS ? { c, r } : undefined;
    };
    canvas.addEventListener("pointermove", (e) => { this.hover = cellAt(e); this.showCursor(); });
    canvas.addEventListener("pointerdown", (e) => {
      this.wakeAudio();
      if (this.state !== "play") return;
      const cell = cellAt(e);
      if (!cell) { this.selected = undefined; this.showPanel(); return; }
      this.hover = cell;
      this.selected = this.selected && this.selected.c === cell.c && this.selected.r === cell.r ? undefined : cell;
      if (this.selected && this.blocked[cell.c][cell.r]) { this.toast("You can't build on the path or on trees.", 1.4); this.selected = undefined; }
      this.showPanel();
      this.showCursor();
    });
    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); if (this.state === "play") this.startWave(); }
      else if (e.code === "Escape" || e.code === "KeyP") { if (this.state === "play") this.pause(); else if (this.state === "pause") this.resume(); }
      else if (e.code === "KeyF") this.toggleSpeed();
      else if (e.code === "KeyH") this.fixCastle();
      else if (/^Digit[1-5]$/.test(e.code) && this.state === "play" && this.selected) {
        const t = this.towerAt(this.selected.c, this.selected.r);
        if (!t) this.build(TOWERS[Number(e.code.slice(5)) - 1]);
      } else if (e.code === "KeyU" && this.selected) { const t = this.towerAt(this.selected.c, this.selected.r); if (t) this.upgrade(t); }
      else if (e.code === "KeyX" && this.selected) { const t = this.towerAt(this.selected.c, this.selected.r); if (t) this.sell(t); }
    });
  }

  private showCursor() {
    const cell = this.selected ?? this.hover;
    this.cursor.visible = !!cell && this.state === "play";
    this.rangeRing.visible = false;
    if (!cell) return;
    this.cursor.position.x = cellX(cell.c);
    this.cursor.position.z = cellZ(cell.r);
    const bad = this.blocked[cell.c][cell.r];
    (this.cursor.material as THREE.MeshBasicMaterial).color.setHex(bad ? 0xff5a5a : this.selected ? 0xffe07a : 0xffffff);
    const t = this.towerAt(cell.c, cell.r);
    if (t) {
      const R = t.info.range[t.level - 1] * T;
      this.rangeRing.visible = true;
      this.rangeRing.position.set(t.x, 0.08, t.z);
      this.rangeRing.scale.setScalar(R);
    }
  }

  // --- HUD and menus ---------------------------------------------------------------------------------

  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, style);
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }

  private button(parent: HTMLElement, label: string, color: string, fn: () => void, off = false, style: Partial<CSSStyleDeclaration> = {}) {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, { padding: "12px 22px", borderRadius: "14px", border: "3px solid #fff", background: off ? "#4a4a5a" : color, color: "#fff", font: `900 20px ${FONT}`, cursor: off ? "default" : "pointer", opacity: off ? "0.6" : "1", minWidth: "260px", ...style });
    b.onclick = (e) => { e.stopPropagation(); if (!off) { this.wakeAudio(); fn(); } };
    parent.appendChild(b);
    return b;
  }

  private buildHud() {
    this.ui.hud = this.div({ position: "fixed", left: "16px", top: "12px", color: "#fff", font: `900 24px ${FONT}`, textShadow: "0 3px 6px #000", pointerEvents: "none", lineHeight: "1.5", display: "none" });
    this.ui.toast = this.div({ position: "fixed", left: "50%", top: "70px", transform: "translateX(-50%)", maxWidth: "720px", padding: "12px 20px", borderRadius: "16px", background: "rgba(10,10,30,0.75)", color: "#fff", font: `800 20px ${FONT}`, textAlign: "center", pointerEvents: "none", opacity: "0", transition: "opacity 0.3s" });
    this.ui.controls = this.div({ position: "fixed", right: "14px", top: "12px", display: "none", gap: "8px" });
    this.button(this.ui.controls, "▶ Send wave", "#2a8a4a", () => this.startWave(), false, { minWidth: "0", padding: "10px 16px", fontSize: "18px" }).id = "ss-wave";
    this.button(this.ui.controls, "❤️ Fix castle · 🪙40", "#c83a5a", () => this.fixCastle(), false, { minWidth: "0", padding: "10px 16px", fontSize: "18px" }).id = "ss-heal";
    this.button(this.ui.controls, "⏩ ×1", "#2a6ad8", () => this.toggleSpeed(), false, { minWidth: "0", padding: "10px 16px", fontSize: "18px" }).id = "ss-speed";
    this.button(this.ui.controls, "⏸", "#5a5a6a", () => this.pause(), false, { minWidth: "0", padding: "10px 16px", fontSize: "18px" });
    this.ui.panel = this.div({ position: "fixed", left: "50%", bottom: "14px", transform: "translateX(-50%)", display: "none", gap: "8px", padding: "10px", borderRadius: "18px", background: "rgba(10,10,30,0.8)", flexWrap: "wrap", justifyContent: "center", maxWidth: "96vw" });
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "safe center", gap: "12px", background: "rgba(8,20,30,0.8)", color: "#fff", font: `800 20px ${FONT}`, textAlign: "center", overflowY: "auto", padding: "20px" });
  }

  private updateHud() {
    this.ui.hud.innerHTML = `❤️ ${Math.max(0, this.hearts)} &nbsp; 🪙 ${this.coins}<br><span style="font-size:18px">${this.map.emoji} ${this.map.name} · Wave ${this.wave} / ${this.map.waves}</span>`;
    const heal = document.getElementById("ss-heal");
    if (heal) {
      const can = this.hearts < START_HEARTS && !this.waveRunning && this.slimes.length === 0 && !this.fixedThisBreak && this.coins >= this.healCost();
      heal.style.opacity = can ? "1" : "0.5";
      heal.innerHTML = this.fixedThisBreak ? "❤️ Fixed!" : `❤️ Fix castle · 🪙${this.healCost()}`;
    }
    const w = document.getElementById("ss-wave") as HTMLButtonElement | null;
    if (w) {
      const canSend = !this.waveRunning && this.wave < this.map.waves;
      w.style.opacity = canSend ? "1" : "0.5";
      w.innerHTML = this.wave === 0 ? "▶ Start! (Space)" : this.wave >= this.map.waves ? "Last wave!" : "▶ Next wave";
    }
    if (this.selected) this.showPanel();
  }

  private showPanel() {
    const p = this.ui.panel;
    p.innerHTML = "";
    const sel = this.selected;
    if (!sel || this.state !== "play") { p.style.display = "none"; this.showCursor(); return; }
    p.style.display = "flex";
    const small = { minWidth: "0", padding: "8px 12px", fontSize: "16px" };
    const t = this.towerAt(sel.c, sel.r);
    if (!t) {
      TOWERS.forEach((info, i) => {
        const can = this.coins >= info.cost;
        this.button(p, `<div style="font-size:26px">${info.emoji}</div>${info.name} · 🪙${info.cost}<div style="font-size:12px;font-weight:600;opacity:0.85">${info.what} (${i + 1})</div>`, "#2a6ad8", () => this.build(info), !can, { ...small, width: "150px" });
      });
    } else {
      const L = t.level - 1;
      this.div({ color: "#fff", font: `800 17px ${FONT}`, padding: "6px 10px", alignSelf: "center" }, p, `${t.info.emoji} ${t.info.name} · level ${t.level}${"⭐".repeat(t.level)}<br><span style="font-size:13px;font-weight:600">${t.info.what}</span>`);
      if (t.level < 3) {
        const cost = t.info.up[L];
        this.button(p, `⬆ Upgrade · 🪙${cost} (U)`, "#2a8a4a", () => this.upgrade(t), this.coins < cost, small);
      } else this.div({ color: "#ffe07a", font: `900 17px ${FONT}`, alignSelf: "center", padding: "0 8px" }, p, "MAX LEVEL!");
      this.button(p, `💰 Sell · 🪙${Math.floor(t.spent * 0.7)} (X)`, "#a83a3a", () => this.sell(t), false, small);
    }
    this.button(p, "✖", "#5a5a6a", () => { this.selected = undefined; this.showPanel(); }, false, small);
    this.showCursor();
  }

  private toast(text: string, secs = 2) {
    this.ui.toast.innerHTML = text;
    this.ui.toast.style.opacity = "1";
    this.toastT = secs;
  }
  private floatToast(text: string) { this.toast(text, 1.2); }

  /** Fixing gets pricier every time you do it. */
  private healCost() { return HEAL_COST + this.fixes * 30; }
  private fixes = 0;
  private fixedThisBreak = false;

  /** Between waves (once per break), pay coins to fix your castle: +2 hearts. */
  private fixCastle() {
    if (this.state !== "play") return;
    if (this.hearts >= START_HEARTS) { this.toast("Your castle is already fully fixed! ❤️", 1.4); return; }
    if (this.waveRunning || this.slimes.length > 0) { this.toast("You can only fix the castle between waves, when no slimes are around!", 2); return; }
    if (this.fixedThisBreak) { this.toast("You already fixed the castle this break. Beat the next wave first!", 2); return; }
    const cost = this.healCost();
    if (this.coins < cost) { this.toast(`You need ${cost} 🪙 to fix the castle.`, 1.4); return; }
    this.coins -= cost;
    this.hearts = Math.min(START_HEARTS, this.hearts + 2);
    this.fixes++;
    this.fixedThisBreak = true;
    const end = this.path[this.path.length - 1];
    this.puff(end.x, end.z, 0xff6a8a, 10);
    this.jingle([660, 880], 0.08);
    this.updateHud();
  }

  private toggleSpeed() {
    this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1;
    const b = document.getElementById("ss-speed");
    if (b) b.innerHTML = `⏩ ×${this.speed}`;
  }

  private menu(html: string, buttons: [string, string, () => void, boolean?][]) {
    this.ui.hud.style.display = "none";
    this.ui.controls.style.display = "none";
    this.ui.panel.style.display = "none";
    this.cursor.visible = false;
    this.rangeRing.visible = false;
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.div({}, m, html);
    for (const [label, color, fn, off] of buttons) this.button(m, label, color, fn, off);
  }

  private showTitle() {
    this.state = "menu";
    const stars = this.save.stars.reduce((a, b) => a + b, 0);
    this.menu(`<div style="font-size:min(12vw,72px)">🟢 Slime Siege 🏰</div>
      <div style="font-size:20px;max-width:640px">Slimes are hopping toward your castle! Click the grass to build towers, upgrade them, and stop every wave before they get in.</div>
      <div>⭐ ${stars} / ${MAPS.length * 3} stars</div>`, [
      ["▶ Play", "#2a8a4a", () => this.showMaps()],
      ["❓ How to play", "#2a6ad8", () => this.showHelp()],
      ["🏠 Back to all games", "#5a5a6a", () => (location.search = "")],
    ]);
  }

  private showHelp() {
    this.menu(`<div style="font-size:44px">❓ How to play</div>
      <div style="font-size:18px;max-width:640px;text-align:left;line-height:1.6">
      🖱️ Click a grass tile, then pick a tower to build it (or press 1-5).<br>
      🏹 <b>Archer</b>: fast arrows. 💣 <b>Cannon</b>: hits a whole group. ❄️ <b>Frost</b>: slows slimes.<br>
      🔥 <b>Flame</b>: burns slimes right next to it. ⚡ <b>Lightning</b>: zaps jump between slimes.<br>
      ⬆ Click a tower to upgrade it (U) or sell it (X). Each tower goes up to level 3.<br>
      ▶ Press <b>Space</b> to send the next wave. Sending it early gives bonus coins!<br>
      ⏩ Press <b>F</b> to speed up the game. Esc pauses.<br>
      ❤️ Lost hearts? Between waves, press <b>❤️ Fix castle</b> (or H) to get 2 back. Only once per break, and it costs more each time!<br>
      🟢 Green slimes are easy. 🔵 Blue ones are fast. 🔴 Red ones are tough. 🟣 Purple ones split in two! 🟡 Gold ones give lots of coins.<br>
      👑 Watch out for the King Slime!<br>
      ⭐ Keep 15 hearts or more for 3 stars.</div>`, [["⬅ Back", "#5a5a6a", () => this.showTitle()]]);
  }

  private showMaps() {
    this.state = "menu";
    this.menu(`<div style="font-size:44px">🗺️ Pick a map</div>`, []);
    const grid = this.div({ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center", maxWidth: "1000px" }, this.ui.menu);
    MAPS.forEach((m, i) => {
      const open = this.unlocked(i);
      const s = this.save.stars[i];
      this.button(grid, `<div style="font-size:30px">${open ? m.emoji : "🔒"}</div><div>${i + 1}. ${m.name}</div><div style="font-size:16px">${open ? "⭐".repeat(s) + "☆".repeat(3 - s) : "Beat the map before"}</div><div style="font-size:13px;opacity:0.85">${m.waves} waves</div>`, i === MAPS.length - 1 ? "#a82a3a" : "#2a6ad8", () => this.startMap(i), !open, { minWidth: "0", width: "180px" });
    });
    this.button(this.ui.menu, "⬅ Back", "#5a5a6a", () => this.showTitle());
  }

  private startMap(i: number) {
    this.loadMap(i);
    this.waveDone = 0;
    this.ui.menu.style.display = "none";
    this.ui.hud.style.display = "block";
    this.ui.controls.style.display = "flex";
    this.state = "play";
    const b = document.getElementById("ss-speed");
    if (b) b.innerHTML = "⏩ ×1";
    this.updateHud();
    this.toast(i === 0 ? "Click a grass tile to build a tower, then press ▶ Start!" : `${this.map.emoji} ${this.map.name}: get ready!`, 4);
  }

  private pause() {
    this.state = "pause";
    this.menu(`<div style="font-size:48px">⏸ Paused</div>`, [
      ["▶ Keep playing", "#2a8a4a", () => this.resume()],
      ["🔁 Restart map", "#2a6ad8", () => this.startMap(this.mapIndex)],
      ["🗺️ Pick a map", "#6a4ab8", () => this.showMaps()],
    ]);
  }
  private resume() {
    this.ui.menu.style.display = "none";
    this.ui.hud.style.display = "block";
    this.ui.controls.style.display = "flex";
    this.state = "play";
    this.showPanel();
  }

  // --- Camera and sound ---------------------------------------------------------------------------

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // Back the camera up far enough to fit the whole field on screen.
    const fitW = (COLS * T + 4) / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) / this.camera.aspect;
    const fitH = (ROWS * T + 8) / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const d = Math.max(fitW, fitH) * 1.02;
    this.camera.position.set(0, d * 0.86, d * 0.52 + 2);
    this.camera.lookAt(0, 0, 1.5);
    this.camera.updateProjectionMatrix();
  }

  private wakeAudio() {
    if (!this.audio) { try { this.audio = new AudioContext(); } catch { /* no sound */ } }
    if (this.audio?.state === "suspended") void this.audio.resume();
  }
  private beep(f0: number, f1: number, dur: number, type: OscillatorType = "triangle", vol = 0.05) {
    const a = this.audio;
    if (!a || a.state !== "running") return;
    const t = a.currentTime;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur);
  }
  private jingle(notes: number[], step = 0.1) { notes.forEach((f, i) => setTimeout(() => this.beep(f, f, 0.18, "triangle", 0.05), i * step * 1000)); }
}
