// Tank Blitz: a 3D tank team battle. Drive across the hills, aim your cannon with the mouse, lob shells over
// rocks and buildings, and wipe out the enemy team. Press 1-9 to jump between your tanks.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// --- Tanks you can drive -------------------------------------------------------------------------
interface TankDef {
  id: string; name: string; emoji: string; desc: string; body: number; accent: number;
  hp: number; speed: number; turn: number; reload: number; dmg: number; splash: number; shellSpeed: number; size: number;
}
const TANKS: TankDef[] = [
  { id: "ranger", name: "Ranger", emoji: "🪖", desc: "Good at everything", body: 0x6a8a4a, accent: 0x3a4a2a, hp: 100, speed: 1, turn: 1, reload: 1.6, dmg: 30, splash: 10, shellSpeed: 230, size: 1 },
  { id: "scout", name: "Scout", emoji: "💨", desc: "Super fast, but thin armor", body: 0xd8c070, accent: 0x6a5a2a, hp: 70, speed: 1.45, turn: 1.3, reload: 1.3, dmg: 22, splash: 8, shellSpeed: 240, size: 0.85 },
  { id: "goliath", name: "Goliath", emoji: "🛡️", desc: "Huge and tough, slow to move", body: 0x5a5a62, accent: 0x2a2a30, hp: 200, speed: 0.7, turn: 0.7, reload: 2.2, dmg: 42, splash: 12, shellSpeed: 220, size: 1.3 },
  { id: "howitzer", name: "Howitzer", emoji: "💥", desc: "Giant explosions, slow reload", body: 0x8a6a4a, accent: 0x4a3020, hp: 95, speed: 0.85, turn: 0.85, reload: 3, dmg: 55, splash: 22, shellSpeed: 210, size: 1.1 },
  { id: "blaster", name: "Blaster", emoji: "🔫", desc: "Shoots super fast small shells", body: 0x3a6aa8, accent: 0x1a2a4a, hp: 90, speed: 1.1, turn: 1.1, reload: 0.6, dmg: 13, splash: 6, shellSpeed: 260, size: 0.95 },
  { id: "sniper", name: "Longshot", emoji: "🎯", desc: "Super fast shells that fly far and straight", body: 0xe8e8e0, accent: 0x8a2a2a, hp: 85, speed: 1, turn: 1, reload: 2.2, dmg: 45, splash: 7, shellSpeed: 340, size: 1 },
  { id: "crusher", name: "Crusher", emoji: "🔩", desc: "Tough and fast. Rams enemies!", body: 0xb84a2a, accent: 0x3a1a10, hp: 140, speed: 1.15, turn: 0.9, reload: 1.9, dmg: 32, splash: 10, shellSpeed: 225, size: 1.15 },
  { id: "shadow", name: "Shadow", emoji: "👻", desc: "Dark and sneaky, turns super sharp", body: 0x2a2a35, accent: 0x8a4ae8, hp: 85, speed: 1.25, turn: 1.5, reload: 1.4, dmg: 26, splash: 9, shellSpeed: 240, size: 0.95 },
];
const DIFFS = [
  { name: "Really Easy", emoji: "🍼", color: "#5ad85a", k: 0.45 },
  { name: "Easy", emoji: "🙂", color: "#3aa8d8", k: 0.75 },
  { name: "Medium", emoji: "😐", color: "#8a8ad8", k: 0.9 },
  { name: "Hard", emoji: "😤", color: "#e8a030", k: 1.05 },
  { name: "Very Hard", emoji: "😈", color: "#d8483a", k: 1.35 },
  { name: "World Ending", emoji: "☠️", color: "#5a1a6a", k: 1.8 },
];
const FLYABLE = 9; // Tanks 1-9: you can drive these
const OTHERS = 11; // the rest of your team drives on its own
const ENEMIES = 20;
const MAP = 650;
const GRAVITY = 40;
const HAZE = 0xd8e6ee;
const SUN_DIR = new THREE.Vector3(0.5, 0.75, 0.45).normalize();
const SAVE_KEY = "tank-blitz-save";
const DIFF_KEY = "tank-blitz-difficulty";
const BEST_KEY = "tank-blitz-best";
const TEAM_COLORS = [{ body: 0x4a7ac8, accent: 0x1a2a5a }, { body: 0xb83a32, accent: 0x4a1410 }];

interface Rock { x: number; z: number; r: number; h: number }
interface Tank {
  g: THREE.Group; turret: THREE.Group; barrel: THREE.Group; pos: THREE.Vector3; yaw: number; tYaw: number; pitch: number;
  speed: number; hp: number; max: number; team: 0 | 1; slot: number; kind: TankDef; name: string; reload: number; mgT: number;
  target: Tank | null; retargetT: number; strafeT: number; strafe: number; dead: boolean; flash: number; smokeT: number; aimErr: number;
}
interface Shell { m: THREE.Mesh; pos: THREE.Vector3; vel: THREE.Vector3; team: 0 | 1; byMe: boolean; dmg: number; splash: number; life: number }
interface Bullet { pos: THREE.Vector3; vel: THREE.Vector3; team: 0 | 1; byMe: boolean; life: number }
interface Bit { m: THREE.Mesh; vel: THREE.Vector3; life: number; grow: number; fall: boolean }
interface Crate { g: THREE.Group; pos: THREE.Vector3 }
interface Progress { tank: string; diff: number; battle: number; score: number; kills: number; pick?: boolean; up: Record<string, number> }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const angDiff = (a: number, b: number) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

/** How high the ground is: rolling hills. */
function hills(x: number, z: number): number {
  return 16 * Math.sin(x * 0.0042) * Math.cos(z * 0.0051) + 8 * Math.sin(x * 0.011 + 1) * Math.sin(z * 0.0093 + 2) + 3 * Math.sin(x * 0.031) * Math.cos(z * 0.027);
}

// --- Models -----------------------------------------------------------------------------------
const metalCache = new Map<string, THREE.MeshStandardMaterial>();
function metal(color: number, rough = 0.55): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}`;
  let m = metalCache.get(key);
  if (!m) metalCache.set(key, (m = new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: rough })));
  return m;
}
function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const modelCache = new Map<string, { hull: THREE.Group; turret: THREE.Group; barrel: THREE.Group }>();
/** A tank: hull with tracks, a turret that spins, and a barrel that tilts up and down. Nose points along +Z. */
function tankModel(d: TankDef, body: number, accent: number) {
  const key = `${d.id}|${body}|${accent}`;
  let base = modelCache.get(key);
  if (!base) {
    const B = metal(body), A = metal(accent), T = metal(0x2a2a2a, 0.9), W = metal(0x4a4a4a, 0.7);
    const hull = new THREE.Group();
    put(new THREE.BoxGeometry(4.2, 1.4, 6.6), B, 0, 1.5, 0, hull);
    put(new THREE.BoxGeometry(3.6, 0.6, 1.6), B, 0, 1.2, 3.6, hull).rotation.x = 0.5;
    for (const s of [-1, 1]) {
      put(new THREE.BoxGeometry(1.2, 1.3, 7.2), T, s * 2.4, 0.75, 0, hull);
      for (let k = 0; k < 5; k++) put(new THREE.CylinderGeometry(0.55, 0.55, 1.3, 12), W, s * 2.4, 0.7, -2.6 + k * 1.3, hull).rotation.z = Math.PI / 2;
      put(new THREE.BoxGeometry(1.3, 0.15, 7.4), A, s * 2.4, 1.45, 0, hull);
    }
    put(new THREE.BoxGeometry(1, 0.5, 0.6), A, 1.2, 2.4, -2.8, hull);
    const turret = new THREE.Group();
    put(new THREE.CylinderGeometry(1.5, 1.8, 1.1, 14), B, 0, 0, 0, turret);
    put(new THREE.BoxGeometry(2.6, 0.9, 2.6), B, 0, 0.1, -0.6, turret);
    put(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 10), A, 0.6, 0.75, -0.8, turret);
    const barrel = new THREE.Group();
    const len = d.id === "sniper" ? 6.5 : d.id === "howitzer" ? 3.8 : d.id === "blaster" ? 4.2 : 5;
    const thick = d.id === "howitzer" ? 0.45 : d.id === "blaster" ? 0.2 : 0.28;
    if (d.id === "blaster") {
      for (const x of [-0.3, 0.3]) put(new THREE.CylinderGeometry(thick, thick, len, 10), A, x, 0, len / 2, barrel).rotation.x = Math.PI / 2;
    } else put(new THREE.CylinderGeometry(thick, thick * 1.1, len, 12), A, 0, 0, len / 2, barrel).rotation.x = Math.PI / 2;
    put(new THREE.CylinderGeometry(thick * 1.5, thick * 1.5, 0.6, 10), A, 0, 0, len, barrel).rotation.x = Math.PI / 2;
    base = { hull: bake(hull), turret: bake(turret), barrel: bake(barrel) };
    modelCache.set(key, base);
  }
  const g = new THREE.Group();
  g.add(base.hull.clone());
  const turret = new THREE.Group();
  turret.position.y = 2.75;
  turret.add(base.turret.clone());
  g.add(turret);
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.15, 1);
  barrel.add(base.barrel.clone());
  turret.add(barrel);
  g.scale.setScalar(d.size);
  return { g, turret, barrel };
}
function numberTag(n: number, color: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.beginPath();
  g.arc(32, 32, 28, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#fff";
  g.lineWidth = 5;
  g.stroke();
  g.fillStyle = "#fff";
  g.font = "bold 40px 'Trebuchet MS', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(n), 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, sizeAttenuation: false }));
  s.scale.set(0.032, 0.032, 1);
  s.position.y = 6;
  s.renderOrder = 5;
  return s;
}

const SHELL_GEO = new THREE.SphereGeometry(0.45, 8, 6);
const BULLET_GEO = new THREE.CapsuleGeometry(0.12, 1.6, 2, 5).rotateX(Math.PI / 2);
const BIT_GEO = new THREE.SphereGeometry(1, 6, 4);
const BOOM_MATS = [glow(0xffe040, 0.95), glow(0xff8a2a, 0.9), glow(0xff3a1a, 0.85), glow(0x3a3a3a, 0.6)];
const DUST_MAT = glow(0xc8b890, 0.5);
const SMOKE_MAT = glow(0x555555, 0.5);
const MAX_BITS = 800;
const MAX_BULLETS = 1500;

// --- The game --------------------------------------------------------------------------------
export class TankGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(65, 1, 0.5, 4000);
  private last = performance.now();
  private keys = new Set<string>();
  private mouseFire = false;
  private mouseMg = false;
  private audio: AudioContext | null = null;
  private mode: "title" | "play" | "pick" | "lost" | "dead" = "title";
  private paused = false;
  private def = TANKS[0];
  private diff = 1;
  private rocks: Rock[] = [];

  private tanks: Tank[] = [];
  private me: Tank | null = null;
  private lastPos = new THREE.Vector3();
  private shells: Shell[] = [];
  private bullets: Bullet[] = [];
  private bulletMesh: THREE.InstancedMesh[] = [];
  private bits: Bit[] = [];
  private crates: Crate[] = [];
  private crateT = 10;
  private marker!: THREE.Mesh;
  private titleTank: THREE.Group | null = null;

  // Upgrades (they count in every tank you drive).
  private up = { armor: 0, reload: 1, dmg: 1, speed: 1, splash: 1, regen: 0 };
  private respawnT = 0;
  private winT = 0;
  private lostT = 0;
  private hurtFlash = 0;
  private shake = 0;
  private battle = 0;
  private score = 0;
  private kills = 0;
  private best = 0;
  private battleScore = 0;
  private battleKills = 0;
  private toastT = 0;
  private ui = {} as {
    hud: HTMLDivElement; teams: HTMLDivElement; bars: HTMLDivElement; cross: HTMLDivElement; toast: HTMLDivElement;
    menu: HTMLDivElement; flash: HTMLDivElement; radar: HTMLCanvasElement; arrow: HTMLDivElement;
  };

  constructor(host: HTMLElement) {
    try {
      this.best = Number(localStorage.getItem(BEST_KEY)) || 0;
      const d = localStorage.getItem(DIFF_KEY);
      if (d !== null && Number(d) >= 0 && Number(d) < DIFFS.length) this.diff = Number(d);
    } catch { /* no saving */ }
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.background = new THREE.Color(HAZE);
    this.scene.fog = new THREE.Fog(HAZE, 300, 1300);
    this.scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x6a5a3a, 1.3));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
    sun.position.copy(SUN_DIR).multiplyScalar(400);
    this.scene.add(sun);
    this.buildWorld();
    for (const color of [0xffe060, 0xff6a4a]) {
      const im = new THREE.InstancedMesh(BULLET_GEO, glow(color), MAX_BULLETS);
      im.count = 0;
      im.frustumCulled = false;
      this.scene.add(im);
      this.bulletMesh.push(im);
    }
    this.marker = new THREE.Mesh(new THREE.RingGeometry(2.2, 3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.85, depthTest: false }));
    this.marker.renderOrder = 4;
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.buildUi();
    this.bindInput();
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  private get k() { return DIFFS[this.diff].k; }
  /** Tank 1 is the one you picked; Tanks 2-9 are other kinds. */
  private slotTank(slot: number): TankDef {
    return slot <= 1 ? this.def : TANKS.filter((t) => t !== this.def)[(slot - 2) % (TANKS.length - 1)];
  }

  // --- The world ---
  private buildWorld() {
    const s = this.scene;
    // Sky.
    const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x3a7ad8) }, bottom: { value: new THREE.Color(HAZE) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.5 + 0.02, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.6)), 1.0); }",
    }));
    s.add(sky);
    // Hilly ground with grass, dirt and darker valleys.
    const size = MAP * 2 + 600, n = 160;
    const geo = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = hills(x, z);
      pos.setY(i, h);
      const patch = Math.sin(x * 0.05) * Math.cos(z * 0.043) + Math.sin(x * 0.13 + z * 0.09) * 0.5;
      if (patch > 0.9) c.setHex(0x9a8a5a);
      else c.setHex(0x6aa84a).lerp(new THREE.Color(0x3a7a32), THREE.MathUtils.clamp(0.5 - h / 40, 0, 1)).lerp(new THREE.Color(0x8ab85a), Math.max(0, patch) * 0.4);
      const out = Math.max(Math.abs(x), Math.abs(z)) > MAP + 20;
      if (out) c.lerp(new THREE.Color(0x5a6a4a), 0.4);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    s.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
    // A fence of posts around the battlefield.
    const fence = new THREE.Group();
    for (let i = -MAP; i <= MAP; i += 25) {
      for (const [x, z] of [[i, -MAP], [i, MAP], [-MAP, i], [MAP, i]]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(1, 4, 1), toon(0x8a6a3a));
        post.position.set(x, hills(x, z) + 2, z);
        fence.add(post);
      }
    }
    s.add(bake(fence));
    // Rocks, ruined buildings and trees to hide behind.
    let seed = 11;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const geos: THREE.BufferGeometry[] = [];
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a8a82, roughness: 0.95, flatShading: true });
    const walls = new THREE.Group();
    for (let i = 0; i < 70; i++) {
      const x = (r() * 2 - 1) * (MAP - 40), z = (r() * 2 - 1) * (MAP - 120);
      if (Math.abs(z) > MAP - 160) continue;
      if (r() < 0.65) {
        const rr = 5 + r() * 10;
        const g = new THREE.IcosahedronGeometry(rr, 0);
        g.scale(1, 0.6 + r() * 0.5, 1);
        g.rotateY(r() * 6);
        g.translate(x, hills(x, z) + rr * 0.25, z);
        geos.push(g);
        this.rocks.push({ x, z, r: rr * 0.95, h: rr * 0.9 });
      } else {
        // A broken-down building.
        const w = 10 + r() * 10, d = 10 + r() * 8, h = 6 + r() * 8, base = hills(x, z);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(pick([0xc8b898, 0xb8a080, 0xa89888])));
        wall.position.set(x, base + h / 2 - 1, z);
        walls.add(wall);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 1, d * 0.7), toon(0x6a4a3a));
        roof.position.set(x - w * 0.15, base + h, z + d * 0.1);
        walls.add(roof);
        this.rocks.push({ x, z, r: Math.max(w, d) * 0.6, h: h - 1 });
      }
    }
    s.add(new THREE.Mesh(mergeGeometries(geos)!, rockMat));
    s.add(bake(walls));
    const trees = new THREE.Group();
    for (let i = 0; i < 160; i++) {
      const x = (r() * 2 - 1) * (MAP + 200), z = (r() * 2 - 1) * (MAP + 200);
      if (this.rocks.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + 6)) continue;
      const inside = Math.abs(x) < MAP && Math.abs(z) < MAP;
      if (inside && Math.abs(z) > MAP - 160) continue;
      const h = hills(x, z), sz = 0.8 + r() * 0.8;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4 * sz, 0.6 * sz, 3 * sz, 5), toon(0x6a4a2a));
      trunk.position.set(x, h + 1.5 * sz, z);
      trees.add(trunk);
      const top = new THREE.Mesh(new THREE.ConeGeometry(3 * sz, 8 * sz, 7), toon(pick([0x2a7a32, 0x3a8a3a, 0x2a6a2a])));
      top.position.set(x, h + 6.5 * sz, z);
      trees.add(top);
      if (inside) this.rocks.push({ x, z, r: 1.5 * sz, h: 9 * sz });
    }
    s.add(bake(trees));
  }

  // --- Tanks ---
  private addTank(team: 0 | 1, x: number, z: number, yaw: number, name: string, slot = 0, kind?: TankDef): Tank {
    const d = kind ?? (team === 0 ? this.slotTank(Math.max(1, slot)) : pick(TANKS));
    const colors = slot > 0 ? { body: d.body, accent: d.accent } : TEAM_COLORS[team];
    const model = tankModel(d, colors.body, colors.accent);
    if (slot > 0) model.g.add(numberTag(slot, "rgba(42,90,216,0.9)"));
    this.scene.add(model.g);
    const k = this.k;
    const max = team === 1 ? Math.round(d.hp * (0.6 + 0.4 * k)) : d.hp;
    const t: Tank = {
      g: model.g, turret: model.turret, barrel: model.barrel, pos: new THREE.Vector3(x, hills(x, z), z), yaw, tYaw: yaw, pitch: 0.05,
      speed: 0, hp: max, max, team, slot, kind: d, name, reload: rand(1, 3), mgT: 0, target: null, retargetT: 0, strafeT: 0, strafe: 1,
      dead: false, flash: 0, smokeT: 0, aimErr: 0,
    };
    this.tanks.push(t);
    this.placeTank(t);
    return t;
  }
  private team(t: 0 | 1) { return this.tanks.filter((x) => x.team === t); }
  private drivable() { return this.tanks.filter((x) => x.team === 0 && x.slot > 0).sort((a, b) => a.slot - b.slot); }
  private maxFor(t: Tank) { return t.kind.hp + this.up.armor; }

  private takeOver(t: Tank, msg = true) {
    if (this.me && this.me !== t && !this.me.dead) {
      const old = this.me;
      old.hp = Math.max(1, (old.hp / old.max) * old.kind.hp);
      old.max = old.kind.hp;
    }
    const frac = t.hp / t.max;
    this.me = t;
    t.max = this.maxFor(t);
    t.hp = Math.max(1, frac * t.max);
    if (msg) {
      this.toast(`🔁 You jump into <b>${t.name}</b>: ${t.kind.emoji} ${t.kind.name}!`, 1.8);
      this.sound("power");
    }
  }
  private switchTo(slot: number) {
    const t = this.drivable().find((x) => x.slot === slot);
    if (!t) { this.toast(`❌ Tank ${slot} got destroyed!`, 1.4); return; }
    if (t === this.me) { this.toast(`You're already in Tank ${slot}!`, 1.2); return; }
    this.takeOver(t);
  }
  private cycle() {
    const list = this.drivable();
    if (!list.length || (list.length === 1 && this.me)) return;
    const i = this.me ? list.indexOf(this.me) : -1;
    this.takeOver(list[(i + 1) % list.length]);
  }

  /** Sit the tank on the hills, tilted to match the slope. */
  private placeTank(t: Tank) {
    const e = 2.5;
    const hx = hills(t.pos.x + e, t.pos.z) - hills(t.pos.x - e, t.pos.z);
    const hz = hills(t.pos.x, t.pos.z + e) - hills(t.pos.x, t.pos.z - e);
    const normal = new THREE.Vector3(-hx, 2 * e, -hz).normalize();
    t.pos.y = hills(t.pos.x, t.pos.z);
    t.g.position.copy(t.pos);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    t.g.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.yaw));
    t.turret.rotation.y = t.tYaw - t.yaw;
    t.barrel.rotation.x = -t.pitch;
    t.g.visible = t.flash > 0 ? Math.floor(t.flash * 30) % 2 === 0 : true;
  }
  /** Where the end of the barrel is, and which way it points. */
  private muzzle(t: Tank): { at: THREE.Vector3; dir: THREE.Vector3 } {
    t.g.updateMatrixWorld(true);
    const len = (t.kind.id === "sniper" ? 6.5 : t.kind.id === "howitzer" ? 3.8 : t.kind.id === "blaster" ? 4.2 : 5) + 0.4;
    const at = new THREE.Vector3(0, 0, len).applyMatrix4(t.barrel.matrixWorld);
    const dir = new THREE.Vector3(Math.sin(t.tYaw) * Math.cos(t.pitch), Math.sin(t.pitch), Math.cos(t.tYaw) * Math.cos(t.pitch));
    return { at, dir };
  }
  private fire(t: Tank) {
    const { at, dir } = this.muzzle(t);
    const isMe = t === this.me;
    const reload = t.kind.reload * (isMe ? this.up.reload : t.team === 1 ? 1 / Math.min(1.4, this.k) : 1);
    t.reload = reload;
    const m = new THREE.Mesh(SHELL_GEO, glow(t.team === 0 ? 0xfff080 : 0xffa070));
    m.position.copy(at);
    m.scale.setScalar(t.kind.id === "howitzer" ? 1.6 : t.kind.id === "blaster" ? 0.7 : 1);
    this.scene.add(m);
    const dmg = t.kind.dmg * (isMe ? this.up.dmg : t.team === 1 ? this.k : 1);
    this.shells.push({ m, pos: at.clone(), vel: dir.clone().multiplyScalar(t.kind.shellSpeed), team: t.team, byMe: isMe, dmg, splash: t.kind.splash * (isMe ? this.up.splash : 1), life: 8 });
    // Muzzle flash and smoke.
    for (let i = 0; i < 6; i++) this.bit(at.clone().addScaledVector(dir, rand(0, 2)), pick([BOOM_MATS[0], BOOM_MATS[1]]), rand(0.6, 1.2), dir.clone().multiplyScalar(rand(4, 12)), 0.25, -1);
    for (let i = 0; i < 4; i++) this.bit(at.clone(), SMOKE_MAT, rand(0.8, 1.4), new THREE.Vector3(rand(-2, 2), rand(1, 3), rand(-2, 2)), 1, 2);
    if (t.pos.distanceTo(this.lastPos) < 400) this.sound(isMe ? "cannon" : "farCannon");
    if (isMe) this.shake = Math.min(1.2, this.shake + 0.5);
  }
  private machineGun(t: Tank) {
    const { at, dir } = this.muzzle(t);
    const aim = dir.clone().add(new THREE.Vector3(rand(-0.015, 0.015), rand(-0.01, 0.01), rand(-0.015, 0.015))).normalize();
    if (this.bullets.length < MAX_BULLETS * 2) this.bullets.push({ pos: at.clone(), vel: aim.multiplyScalar(320), team: t.team, byMe: t === this.me, life: 0.9 });
    if (t === this.me) this.sound("mg");
  }

  // --- Screens ---
  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", ...style });
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }
  private buildUi() {
    const sh = "0 2px 4px rgba(0,0,0,0.7)";
    this.ui.flash = this.div({ position: "fixed", inset: "0", pointerEvents: "none", background: "radial-gradient(transparent 40%, rgba(255,0,0,0.6))", opacity: "0" });
    this.ui.hud = this.div({ position: "fixed", left: "14px", top: "12px", fontSize: "20px", fontWeight: "900", textShadow: sh, background: "rgba(0,0,0,0.3)", padding: "10px 16px", borderRadius: "14px", lineHeight: "1.5" });
    this.ui.teams = this.div({ position: "fixed", right: "14px", top: "12px", fontSize: "20px", fontWeight: "900", textShadow: sh, background: "rgba(0,0,0,0.3)", padding: "10px 16px", borderRadius: "14px", lineHeight: "1.5", textAlign: "right" });
    this.ui.bars = this.div({ position: "fixed", left: "14px", bottom: "14px", width: "280px", fontSize: "17px", fontWeight: "900", textShadow: sh });
    this.ui.cross = this.div({ position: "fixed", width: "30px", height: "30px", marginLeft: "-15px", marginTop: "-15px", border: "3px solid #fff", borderRadius: "50%", pointerEvents: "none", boxShadow: "0 0 4px #000" });
    this.ui.arrow = this.div({ position: "fixed", fontSize: "34px", pointerEvents: "none", display: "none", textShadow: sh, color: "#ff4a3a" }, document.body, "➤");
    this.ui.toast = this.div({ position: "fixed", left: "50%", top: "14px", transform: "translateX(-50%)", fontSize: "25px", fontWeight: "900", textShadow: sh, background: "rgba(60,80,40,0.88)", padding: "10px 22px", borderRadius: "16px", border: "3px solid #fff", display: "none", textAlign: "center" });
    this.ui.radar = document.createElement("canvas");
    this.ui.radar.width = this.ui.radar.height = 170;
    Object.assign(this.ui.radar.style, { position: "fixed", right: "14px", bottom: "14px", width: "170px", height: "170px", pointerEvents: "none" });
    document.body.appendChild(this.ui.radar);
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "safe center", flexDirection: "column", gap: "12px", background: "rgba(30,35,20,0.6)", overflowY: "auto", padding: "16px 0" });
  }
  private toast(msg: string, secs = 2.5) {
    this.ui.toast.innerHTML = msg;
    this.ui.toast.style.display = "block";
    this.toastT = secs;
  }
  private button(label: string, color: string, parent: HTMLElement, onClick: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, { fontFamily: "inherit", fontSize: "21px", fontWeight: "900", color: "#fff", background: color, border: "3px solid #fff", borderRadius: "14px", padding: "11px 20px", cursor: "pointer", boxShadow: "0 4px 10px rgba(0,0,0,0.3)" });
    b.onclick = (e) => { e.stopPropagation(); this.wakeAudio(); onClick(); };
    parent.appendChild(b);
    return b;
  }
  private openMenu(): HTMLDivElement {
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    if (document.pointerLockElement) document.exitPointerLock();
    return m;
  }
  private closeMenu() { this.ui.menu.style.display = "none"; }

  private clearField() {
    for (const t of this.tanks) this.scene.remove(t.g);
    for (const s of this.shells) this.scene.remove(s.m);
    for (const b of this.bits) this.scene.remove(b.m);
    for (const c of this.crates) this.scene.remove(c.g);
    this.tanks = [];
    this.shells = [];
    this.bits = [];
    this.bullets = [];
    this.crates = [];
    this.me = null;
    if (this.titleTank) this.scene.remove(this.titleTank);
    this.titleTank = null;
    this.marker.visible = false;
  }

  private showTitle() {
    this.mode = "title";
    this.clearField();
    const tm = tankModel(this.def, this.def.body, this.def.accent);
    tm.g.position.set(0, hills(0, 0), 0);
    this.titleTank = tm.g;
    this.scene.add(tm.g);
    const m = this.openMenu();
    this.div({ fontSize: "62px", fontWeight: "900", textShadow: "0 4px 0 #4a6a2a, 0 8px 16px rgba(0,0,0,0.5)" }, m, "🪖 Tank Blitz");
    const saved = this.loadProgress();
    if (saved) {
      const t = TANKS.find((x) => x.id === saved.tank)!;
      const d = DIFFS[saved.diff] ?? DIFFS[1];
      this.button(`▶ Continue your saved game<div style="font-size:15px;font-weight:normal">${t.emoji} ${t.name} · ${d.emoji} ${d.name} · ${saved.pick ? `Won battle ${saved.battle}!` : `Battle ${saved.battle}`} · ⭐ ${saved.score}</div>`, "#3aa84a", m, () => this.continueGame(saved));
    }
    this.div({ fontSize: "19px", maxWidth: "780px", textAlign: "center", lineHeight: "1.55", background: "rgba(0,0,0,0.35)", padding: "12px 20px", borderRadius: "16px" }, m,
      `<b>🟦 Your team: ${FLYABLE + OTHERS} tanks &nbsp; VS &nbsp; 🟥 Enemy team: ${ENEMIES} tanks!</b><br>` +
      `You drive <b>Tank 1</b> (the one you pick). <b>Tanks 2-9</b> are other kinds: press <b>1</b>-<b>9</b> or <b>Tab</b> to jump in.<br>` +
      "Destroy every enemy tank to win! If your whole team is destroyed, you lose.<br><br>" +
      "🚗 <b>W/S</b> drive · <b>A/D</b> turn · 💨 <b>Shift</b> boost<br>" +
      "🖱️ <b>Mouse</b> aims the cannon (click to grab it). The <b style='color:#ffd23a'>yellow ring</b> shows where your shell will land!<br>" +
      "💥 <b>Left click</b> or <b>F</b> fire cannon · 🔫 <b>Right click</b> or <b>Space</b> machine gun · 🔧 drive over crates to repair · ⏸️ <b>Esc</b> pause");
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
    this.div({ fontSize: "21px", fontWeight: "900" }, m, "Pick your tank:");
    const row = this.div({ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center", maxWidth: "860px" }, m);
    for (const d of TANKS) {
      const hex = `#${d.body.toString(16).padStart(6, "0")}`;
      const b = this.button(`<div style="font-size:32px">${d.emoji}</div>${d.name}<div style="font-size:13px;font-weight:normal">${d.desc}</div><div style="font-size:13px;font-weight:normal;margin-top:4px">❤️ ${d.hp} · 💥 ${d.dmg}</div>`, hex, row, () => this.start(d));
      Object.assign(b.style, { width: "185px", padding: "8px 10px", fontSize: "19px", textShadow: "0 1px 3px #000" });
    }
    if (this.best) this.div({ fontSize: "19px", fontWeight: "900" }, m, `🏆 Best score: ${this.best}`);
    this.button("⬅ All games", "#4a6a8a", m, () => (location.search = ""));
  }

  private start(d: TankDef, go = true) {
    this.def = d;
    this.up = { armor: 0, reload: 1, dmg: 1, speed: 1, splash: 1, regen: 0 };
    this.battle = 0;
    this.score = 0;
    this.kills = 0;
    this.closeMenu();
    if (go) this.startBattle();
  }
  private startBattle() {
    this.clearField();
    this.battle++;
    let first: Tank | null = null;
    for (let i = 0; i < FLYABLE; i++) {
      const t = this.addTank(0, (i - 4) * 22, -MAP + 70, 0, `Tank ${i + 1}`, i + 1);
      first ??= t;
    }
    for (let i = 0; i < OTHERS; i++) this.addTank(0, (i - 5) * 22, -MAP + 30, 0, `Buddy ${i + 1}`, 0, pick(TANKS));
    for (let i = 0; i < ENEMIES; i++) this.addTank(1, ((i % 10) - 4.5) * 22, MAP - 70 + Math.floor(i / 10) * 40, Math.PI, `Enemy ${i + 1}`);
    this.takeOver(first!, false);
    this.battleScore = this.score;
    this.battleKills = this.kills;
    this.saveProgress();
    this.respawnT = 0;
    this.winT = 0;
    this.crateT = 8;
    this.mode = "play";
    this.paused = false;
    this.last = performance.now();
    this.renderer.domElement.requestPointerLock?.();
    this.toast(`🪖 Battle ${this.battle}: ${FLYABLE + OTHERS} vs ${ENEMIES}. Roll out!`, 3);
    this.sound("power");
  }

  private showPause() {
    this.paused = true;
    const m = this.openMenu();
    this.div({ fontSize: "54px", fontWeight: "900" }, m, "⏸️ Paused");
    const row = this.div({ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, m);
    this.button("▶ Keep fighting", "#3aa84a", row, () => this.resume());
    this.button("💾 Save", "#2a8ad8", row, () => { this.saveProgress(); this.showPause(); this.toast(`💾 Saved! You can keep going from Battle ${this.battle} any time.`); });
    this.button("🔄 Start over", "#d8a03a", row, () => this.start(this.def));
    this.button("🏠 Title screen", "#d8483a", row, () => { this.saveProgress(); this.showTitle(); });
    this.div({ fontSize: "16px", opacity: "0.85" }, m, "💾 Your game also saves by itself at the start of every battle.");
  }
  private resume() {
    this.paused = false;
    this.closeMenu();
    this.last = performance.now();
    this.renderer.domElement.requestPointerLock?.();
  }

  private saveProgress(pick = false) {
    if (!this.battle) return;
    const p: Progress = { tank: this.def.id, diff: this.diff, battle: this.battle, score: this.battleScore, kills: this.battleKills, pick, up: { ...this.up } };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(p)); } catch { /* can't save */ }
  }
  private loadProgress(): Progress | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as Progress;
      return TANKS.some((t) => t.id === p.tank) && p.battle > 0 ? p : null;
    } catch { return null; }
  }
  private continueGame(p: Progress) {
    this.start(TANKS.find((t) => t.id === p.tank)!, false);
    this.diff = Math.min(DIFFS.length - 1, Math.max(0, p.diff));
    Object.assign(this.up, p.up);
    this.score = this.battleScore = p.score;
    this.kills = this.battleKills = p.kills;
    if (p.pick) {
      this.battle = p.battle;
      this.showPick();
      return;
    }
    this.battle = p.battle - 1;
    this.startBattle();
    this.toast(`💾 Welcome back! Battle ${p.battle} · ⭐ ${p.score}`, 3);
  }

  private showPick() {
    this.mode = "pick";
    const m = this.openMenu();
    this.div({ fontSize: "50px", fontWeight: "900" }, m, `🏆 Battle ${this.battle} won!`);
    this.div({ fontSize: "22px" }, m, "Pick an upgrade for the next battle:");
    const ups = [
      { emoji: "🛡️", name: "Thicker armor", desc: "+30 health", apply: () => (this.up.armor += 30) },
      { emoji: "⚙️", name: "Fast loader", desc: "Reload 20% faster", apply: () => (this.up.reload *= 0.8) },
      { emoji: "💥", name: "Bigger shells", desc: "+25% damage", apply: () => (this.up.dmg *= 1.25) },
      { emoji: "🌋", name: "Huge blasts", desc: "Explosions 30% bigger", apply: () => (this.up.splash *= 1.3) },
      { emoji: "💨", name: "Turbo engine", desc: "Drive 15% faster", apply: () => (this.up.speed *= 1.15) },
      { emoji: "🔧", name: "Repair crew", desc: "Slowly fixes your tank", apply: () => (this.up.regen += 1.5) },
    ].sort(() => Math.random() - 0.5).slice(0, 3);
    const row = this.div({ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }, m);
    for (const u of ups) {
      const b = this.button(`<div style="font-size:44px">${u.emoji}</div>${u.name}<div style="font-size:16px;font-weight:normal">${u.desc}</div>`, "#4a7a2a", row, () => {
        u.apply();
        this.closeMenu();
        this.startBattle();
      });
      b.style.width = "210px";
    }
    this.button("🏠 Stop fighting: save and go to the title screen", "#6a6a7a", m, () => {
      this.battleScore = this.score;
      this.battleKills = this.kills;
      this.saveProgress(true);
      this.showTitle();
    });
  }
  private showLost() {
    this.mode = "dead";
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem(BEST_KEY, String(this.best)); } catch { /* ignore */ }
    }
    const m = this.openMenu();
    this.div({ fontSize: "54px", fontWeight: "900" }, m, "💥 Your team was destroyed!");
    this.div({ fontSize: "23px", textAlign: "center", lineHeight: "1.6", background: "rgba(0,0,0,0.35)", padding: "12px 22px", borderRadius: "16px" }, m,
      `You made it to battle <b>${this.battle}</b>.<br>🪖 Enemy tanks you destroyed: <b>${this.kills}</b><br>⭐ Score: <b>${this.score}</b><br>🏆 Best: <b>${this.best}</b>`);
    const row = this.div({ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, m);
    this.button(`🔄 Try battle ${this.battle} again`, "#3aa84a", row, () => { const p = this.loadProgress(); if (p) this.continueGame({ ...p, pick: false }); else this.start(this.def); });
    this.button("🏠 Title screen", "#4a6a8a", row, () => this.showTitle());
  }

  // --- Input ---
  private bindInput() {
    const c = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      this.wakeAudio();
      this.keys.add(e.code);
      if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (this.mode !== "play") return;
      if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
        if (this.paused) this.resume();
        else this.showPause();
        return;
      }
      if (this.paused || e.repeat) return;
      const num = /^(Digit|Numpad)([1-9])$/.exec(e.code);
      if (num) this.switchTo(Number(num[2]));
      if (e.code === "Tab" || e.code === "KeyC") this.cycle();
      if (e.code === "KeyF" && this.me && this.me.reload <= 0) this.fire(this.me);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouseFire = this.mouseMg = false; });
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("mousedown", (e) => {
      this.wakeAudio();
      if (this.mode !== "play" || this.paused) return;
      if (!document.pointerLockElement) c.requestPointerLock?.();
      if (e.button === 0) this.mouseFire = true;
      if (e.button === 2) this.mouseMg = true;
    });
    window.addEventListener("mouseup", (e) => { if (e.button === 0) this.mouseFire = false; if (e.button === 2) this.mouseMg = false; });
    window.addEventListener("mousemove", (e) => {
      const me = this.me;
      if (document.pointerLockElement !== c || this.mode !== "play" || this.paused || !me) return;
      me.tYaw -= e.movementX * 0.0025;
      me.pitch = THREE.MathUtils.clamp(me.pitch - e.movementY * 0.0018, -0.12, 0.6);
    });
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement && this.mode === "play" && !this.paused) this.showPause();
    });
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
  private sound(kind: string) {
    switch (kind) {
      case "cannon": this.noise(0.6, 0.45, 500); this.beep(120, 40, 0.4, "sine", 0.3); break;
      case "farCannon": this.noise(0.4, 0.1, 400); break;
      case "boom": this.noise(1, 0.4, 600); this.beep(80, 30, 0.7, "sine", 0.25); break;
      case "mg": this.noise(0.05, 0.08, 2500); break;
      case "hit": this.noise(0.2, 0.3, 1200); this.beep(300, 150, 0.15, "square", 0.05); break;
      case "power": [523, 659, 784, 1046].forEach((f, i) => this.beep(f, f, 0.15, "triangle", 0.12, i * 0.08)); break;
      case "repair": [660, 880, 1100].forEach((f, i) => this.beep(f, f, 0.12, "triangle", 0.12, i * 0.07)); break;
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
  private boom(at: THREE.Vector3, size: number) {
    const near = at.distanceTo(this.lastPos) < 500;
    const n = Math.floor((near ? 20 : 6) * Math.min(size, 3));
    for (let i = 0; i < n; i++) {
      const mat = pick(BOOM_MATS);
      const v = new THREE.Vector3(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(6, 22) * Math.sqrt(size));
      this.bit(at.clone(), mat, rand(0.8, 2) * size, v, rand(0.5, 1.2), mat === BOOM_MATS[3] ? 2.5 : -0.6);
    }
    if (near) for (let i = 0; i < 8; i++) this.bit(at.clone(), DUST_MAT, rand(1, 2), new THREE.Vector3(rand(-8, 8), rand(6, 18), rand(-8, 8)), 1.2, 0.5, true);
    if (near) this.sound("boom");
  }

  // --- Every frame ---
  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.mode === "play" && !this.paused) this.update(dt);
    else if (this.mode === "title") {
      const t = now / 5000;
      this.camera.position.set(Math.cos(t) * 22, hills(0, 0) + 9, Math.sin(t) * 22);
      this.camera.lookAt(0, hills(0, 0) + 2, 0);
    }
    this.updateUi(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    const me = this.me;
    if (me) this.driveMe(me, dt);
    else {
      this.respawnT -= dt;
      if (this.respawnT <= 0) {
        const list = this.drivable();
        if (list.length) {
          let best = list[0];
          for (const t of list) if (t.pos.distanceTo(this.lastPos) < best.pos.distanceTo(this.lastPos)) best = t;
          this.takeOver(best);
        } else {
          const team = this.team(0);
          if (team.length) {
            const t = pick(team);
            this.takeOver(t, false);
            this.toast(`🎲 Tanks 1-9 are gone! You jump into a random tank: <b>${t.name}</b>`, 2.6);
          }
        }
      }
    }
    for (const t of [...this.tanks]) if (t !== this.me && !t.dead) this.ai(t, dt);
    this.bumpTanks();
    for (const t of this.tanks) {
      t.flash -= dt;
      if (t.hp < t.max * 0.35) {
        t.smokeT -= dt;
        if (t.smokeT <= 0) { t.smokeT = 0.15; this.bit(t.pos.clone().add(new THREE.Vector3(0, 4, 0)), SMOKE_MAT, 1, new THREE.Vector3(rand(-1, 1), 4, rand(-1, 1)), 1.4, 1.5); }
      }
      this.placeTank(t);
    }
    this.updateShells(dt);
    this.updateBullets(dt);
    this.updateBits(dt);
    this.updateCrates(dt);
    if (this.winT > 0) {
      this.winT -= dt;
      if (this.winT <= 0) this.showPick();
    }
    if (this.lostT > 0) {
      this.lostT -= dt;
      if (this.lostT <= 0) this.showLost();
    }
    this.updateCamera(dt);
  }

  private driveMe(me: Tank, dt: number) {
    const k = this.keys, d = me.kind;
    let throttle = 0, turn = 0;
    if (k.has("KeyW")) throttle += 1;
    if (k.has("KeyS")) throttle -= 0.6;
    if (k.has("KeyA")) turn += 1;
    if (k.has("KeyD")) turn -= 1;
    if (k.has("ArrowLeft")) me.tYaw += 1.6 * dt;
    if (k.has("ArrowRight")) me.tYaw -= 1.6 * dt;
    if (k.has("ArrowUp")) me.pitch = Math.min(0.6, me.pitch + 0.6 * dt);
    if (k.has("ArrowDown")) me.pitch = Math.max(-0.12, me.pitch - 0.6 * dt);
    const boost = k.has("ShiftLeft") || k.has("ShiftRight") ? 1.5 : 1;
    const top = 26 * d.speed * this.up.speed * boost;
    me.speed += (throttle * top - me.speed) * Math.min(1, dt * 2.5);
    const dy = turn * 1.4 * d.turn * dt;
    me.yaw += dy;
    me.tYaw += dy; // the turret turns with the tank
    this.move(me, dt);
    this.lastPos.copy(me.pos);
    me.reload -= dt;
    me.mgT -= dt;
    if (this.mouseFire && me.reload <= 0) this.fire(me);
    if ((this.mouseMg || k.has("Space")) && me.mgT <= 0) { me.mgT = 0.08; this.machineGun(me); }
    if (this.up.regen) me.hp = Math.min(me.max, me.hp + this.up.regen * dt);
    if (Math.abs(me.speed) > 8 && Math.random() < 0.4) this.bit(me.pos.clone().add(new THREE.Vector3(rand(-2, 2), 0.5, rand(-2, 2))), DUST_MAT, rand(0.6, 1.2), new THREE.Vector3(0, rand(1, 3), 0), 0.8, 1.5);
    // Show where the shell will land.
    const { at, dir } = this.muzzle(me);
    const p = at.clone(), v = dir.multiplyScalar(me.kind.shellSpeed);
    let landed = false;
    for (let i = 0; i < 300; i++) {
      v.y -= GRAVITY * 0.03;
      p.addScaledVector(v, 0.03);
      if (p.y < hills(p.x, p.z) || this.hitRock(p)) { landed = true; break; }
    }
    this.marker.visible = landed;
    if (landed) {
      this.marker.position.set(p.x, hills(p.x, p.z) + 0.6, p.z);
      this.marker.scale.setScalar(me.kind.splash * this.up.splash / 3);
      this.aimPoint.copy(p);
    } else this.aimPoint.copy(at).addScaledVector(dir.normalize(), 400);
  }
  private aimPoint = new THREE.Vector3();

  /** Drive forward, bump into rocks and stay inside the fence. */
  private move(t: Tank, dt: number) {
    const fwd = new THREE.Vector3(Math.sin(t.yaw), 0, Math.cos(t.yaw));
    // Slow down going up steep hills.
    const ahead = hills(t.pos.x + fwd.x * 4, t.pos.z + fwd.z * 4) - hills(t.pos.x, t.pos.z);
    const slope = THREE.MathUtils.clamp(1 - Math.max(0, ahead * Math.sign(t.speed)) * 0.08, 0.4, 1.1);
    t.pos.addScaledVector(fwd, t.speed * slope * dt);
    const rad = 4.2 * t.kind.size;
    for (const r of this.rocks) {
      const dx = t.pos.x - r.x, dz = t.pos.z - r.z, d = Math.hypot(dx, dz), min = r.r + rad;
      if (d < min && d > 0.001) { t.pos.x = r.x + (dx / d) * min; t.pos.z = r.z + (dz / d) * min; t.speed *= 0.9; }
    }
    const lim = MAP - 8;
    t.pos.x = THREE.MathUtils.clamp(t.pos.x, -lim, lim);
    t.pos.z = THREE.MathUtils.clamp(t.pos.z, -lim, lim);
  }
  private bumpTanks() {
    const list = this.tanks;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
      const d = Math.hypot(dx, dz), min = 4.2 * (a.kind.size + b.kind.size);
      if (d < min && d > 0.001) {
        const push = (min - d) / 2;
        a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push;
        b.pos.x += (dx / d) * push; b.pos.z += (dz / d) * push;
        // Crusher rams enemies!
        if (a.team !== b.team) for (const [x, y] of [[a, b], [b, a]]) if (x.kind.id === "crusher" && Math.abs(x.speed) > 15) this.hurt(y, 1, x === this.me);
      }
    }
  }
  private hitRock(p: THREE.Vector3): boolean {
    for (const r of this.rocks) if (Math.abs(p.x - r.x) < r.r && Math.abs(p.z - r.z) < r.r && Math.hypot(p.x - r.x, p.z - r.z) < r.r && p.y < hills(r.x, r.z) + r.h) return true;
    return false;
  }

  /** The computer drives every tank you aren't driving. */
  private ai(t: Tank, dt: number) {
    const d = t.kind, k = this.k;
    t.retargetT -= dt;
    if (t.retargetT <= 0 || !t.target || t.target.dead) {
      t.retargetT = rand(2, 4);
      let best: Tank | null = null, bd = Infinity;
      for (const o of this.tanks) {
        if (o.team === t.team) continue;
        let dist = o.pos.distanceTo(t.pos);
        if (o === this.me && t.team === 1) dist *= k > 1.5 ? 0.5 : 0.75;
        if (dist < bd) { bd = dist; best = o; }
      }
      t.target = best;
      t.aimErr = rand(-1, 1);
    }
    const tgt = t.target;
    let moveYaw = t.yaw, throttle = 0;
    if (tgt) {
      const dx = tgt.pos.x - t.pos.x, dz = tgt.pos.z - t.pos.z, dist = Math.hypot(dx, dz);
      const toward = Math.atan2(dx, dz);
      const want = d.id === "sniper" ? 260 : d.id === "howitzer" ? 230 : d.id === "crusher" ? 20 : 150;
      t.strafeT -= dt;
      if (t.strafeT <= 0) { t.strafeT = rand(2, 4); t.strafe = Math.random() < 0.5 ? -1 : 1; }
      if (dist > want + 40) { moveYaw = toward; throttle = 1; }
      else if (dist < want - 40) { moveYaw = toward + Math.PI; throttle = 0.7; }
      else { moveYaw = toward + (Math.PI / 2) * t.strafe; throttle = 0.6; }
      // Steer around rocks in the way.
      const fwd = new THREE.Vector3(Math.sin(t.yaw), 0, Math.cos(t.yaw));
      for (const r of this.rocks) {
        const ax = r.x - t.pos.x, az = r.z - t.pos.z;
        const along = ax * fwd.x + az * fwd.z;
        if (along < 0 || along > 30) continue;
        const side = ax * fwd.z - az * fwd.x;
        if (Math.abs(side) < r.r + 5) { moveYaw = t.yaw + (side > 0 ? -1 : 1); break; }
      }
      // Aim: point the turret at where the target is going, and tilt the barrel to lob the shell there.
      const lead = tgt.pos.clone().addScaledVector(new THREE.Vector3(Math.sin(tgt.yaw), 0, Math.cos(tgt.yaw)), tgt.speed * (dist / d.shellSpeed));
      const miss = (t.team === 1 ? 1 / k : 1) * 0.06;
      const aimYaw = Math.atan2(lead.x - t.pos.x, lead.z - t.pos.z) + t.aimErr * miss;
      const v = d.shellSpeed, g = GRAVITY, ld = Math.hypot(lead.x - t.pos.x, lead.z - t.pos.z), hy = lead.y - t.pos.y;
      const disc = v ** 4 - g * (g * ld * ld + 2 * hy * v * v);
      const aimPitch = disc > 0 ? Math.atan((v * v - Math.sqrt(disc)) / (g * ld)) + t.aimErr * miss * 0.3 : 0.6;
      const turn = 1.5 * (t.team === 1 ? Math.min(1.6, 0.7 + 0.4 * k) : 1) * dt;
      const dyaw = angDiff(t.tYaw, aimYaw);
      t.tYaw += THREE.MathUtils.clamp(dyaw, -turn, turn);
      t.pitch += THREE.MathUtils.clamp(aimPitch - t.pitch, -turn, turn);
      t.reload -= dt;
      t.mgT -= dt;
      if (t.reload <= 0 && Math.abs(dyaw) < 0.06 && dist < 500 && this.mode === "play") {
        this.fire(t);
        t.aimErr = rand(-1, 1);
      }
      if (dist < 120 && t.mgT <= 0 && Math.abs(dyaw) < 0.1 && this.mode === "play") { t.mgT = 0.15; this.machineGun(t); }
    }
    const dd = angDiff(t.yaw, moveYaw);
    let dy = THREE.MathUtils.clamp(dd, -1.2 * d.turn * dt, 1.2 * d.turn * dt);
    if (Math.abs(dd) > Math.PI * 0.6 && throttle > 0) { throttle = -0.5; dy = -dy; }
    t.yaw += dy;
    t.tYaw += dy;
    const speed = 22 * d.speed * (t.team === 1 ? 0.85 + 0.15 * k : 1);
    t.speed += (throttle * speed - t.speed) * Math.min(1, dt * 2);
    this.move(t, dt);
  }

  private hurt(t: Tank, dmg: number, byMe: boolean) {
    if (t.dead) return;
    t.hp -= dmg;
    t.flash = 0.12;
    if (t === this.me) { this.hurtFlash = 0.4; this.shake = Math.min(1.5, this.shake + dmg / 25); this.sound("hit"); }
    if (t.hp <= 0) this.destroy(t, byMe);
  }
  private destroy(t: Tank, byMe: boolean) {
    t.dead = true;
    this.scene.remove(t.g);
    this.tanks.splice(this.tanks.indexOf(t), 1);
    this.boom(t.pos.clone().add(new THREE.Vector3(0, 3, 0)), 2.2);
    // A burnt wreck stays behind.
    const wreck = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 6), toon(0x2a2422));
    wreck.position.set(t.pos.x, t.pos.y + 0.8, t.pos.z);
    wreck.rotation.y = t.yaw + rand(-0.3, 0.3);
    this.scene.add(wreck);
    this.bits.push({ m: wreck, vel: new THREE.Vector3(), life: 25, grow: 0, fall: false });
    if (t.team === 1 && byMe) {
      this.kills++;
      this.score += Math.round((100 + this.battle * 10) * this.k);
      this.toast(pick(["💥 Tank destroyed!", "🔥 Direct hit!", "💥 Boom!", "🎯 Got one!"]), 1.4);
    } else if (t.slot > 0 && t !== this.me) this.toast(`❌ Tank ${t.slot} got destroyed!`, 1.3);
    if (t === this.me) {
      this.me = null;
      this.lastPos.copy(t.pos);
      this.respawnT = 2.2;
      this.marker.visible = false;
      this.toast("💥 Your tank was destroyed!", 2);
    }
    if (this.mode !== "play") return;
    if (!this.team(0).length && this.lostT <= 0) { this.lostT = 3; this.toast("💥 Your whole team was destroyed!", 3); }
    else if (!this.team(1).length && this.winT <= 0) this.winT = 2;
  }

  private updateShells(dt: number) {
    for (const s of [...this.shells]) {
      s.vel.y -= GRAVITY * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.m.position.copy(s.pos);
      s.life -= dt;
      if (Math.random() < 0.5) this.bit(s.pos.clone(), SMOKE_MAT, 0.4, new THREE.Vector3(), 0.5, 1.5);
      let hit = s.life <= 0 || s.pos.y < hills(s.pos.x, s.pos.z) || this.hitRock(s.pos);
      let direct: Tank | null = null;
      if (!hit) for (const t of this.tanks) {
        if (t.team === s.team) continue;
        const r = 4 * t.kind.size;
        if (Math.abs(t.pos.x - s.pos.x) < r && Math.abs(t.pos.z - s.pos.z) < r && s.pos.y < t.pos.y + 4.5 * t.kind.size && s.pos.y > t.pos.y - 1) { hit = true; direct = t; break; }
      }
      if (!hit) continue;
      this.scene.remove(s.m);
      this.shells.splice(this.shells.indexOf(s), 1);
      this.boom(s.pos.clone(), Math.max(0.8, s.splash / 10));
      // Damage everyone on the other team near the blast.
      for (const t of [...this.tanks]) {
        if (t.team === s.team) continue;
        const d = t.pos.distanceTo(s.pos);
        let dmg = t === direct ? s.dmg : d < s.splash ? s.dmg * 0.6 * (1 - d / s.splash) : 0;
        if (dmg <= 0) continue;
        // Computer tanks shooting computer tanks do less damage, so battles last longer.
        if (t !== this.me && !s.byMe) dmg *= s.team === 1 ? 0.5 * this.k : 0.5;
        this.hurt(t, dmg, s.byMe);
        if (s.byMe && t === direct) this.toast("🎯 Direct hit!", 0.8);
      }
    }
  }
  private updateBullets(dt: number) {
    const keep: Bullet[] = [];
    for (const b of this.bullets) {
      b.pos.addScaledVector(b.vel, dt);
      b.life -= dt;
      let hit = b.pos.y < hills(b.pos.x, b.pos.z);
      if (!hit) for (const t of this.tanks) {
        if (t.team === b.team) continue;
        const r = 3.5 * t.kind.size;
        if (Math.abs(t.pos.x - b.pos.x) < r && Math.abs(t.pos.z - b.pos.z) < r && b.pos.y < t.pos.y + 4 && b.pos.y > t.pos.y - 1) {
          this.hurt(t, t === this.me ? (b.team === 1 ? 1.2 * this.k : 1.2) : b.byMe ? 2 : 0.4, b.byMe);
          hit = true;
          break;
        }
      }
      if (hit && Math.random() < 0.3) this.bit(b.pos.clone(), DUST_MAT, 0.5, new THREE.Vector3(0, 2, 0), 0.4, 1);
      if (!hit && b.life > 0) keep.push(b);
    }
    this.bullets = keep;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), z = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3();
    const n = [0, 0];
    for (const b of this.bullets) {
      if (n[b.team] >= MAX_BULLETS) continue;
      q.setFromUnitVectors(z, d.copy(b.vel).normalize());
      m.compose(b.pos, q, one);
      this.bulletMesh[b.team].setMatrixAt(n[b.team]++, m);
    }
    this.bulletMesh.forEach((im, t) => { im.count = n[t]; im.instanceMatrix.needsUpdate = true; });
  }
  private updateBits(dt: number) {
    const keep: Bit[] = [];
    for (const b of this.bits) {
      b.life -= dt;
      if (b.fall) b.vel.y -= 25 * dt;
      b.m.position.addScaledVector(b.vel, dt);
      b.vel.multiplyScalar(1 - dt * 1.2);
      if (b.grow) b.m.scale.multiplyScalar(Math.max(0.2, 1 + b.grow * dt));
      if (b.life <= 0) this.scene.remove(b.m);
      else keep.push(b);
    }
    this.bits = keep;
  }
  private updateCrates(dt: number) {
    this.crateT -= dt;
    if (this.crateT <= 0 && this.crates.length < 4) {
      this.crateT = rand(14, 22);
      const x = rand(-MAP + 60, MAP - 60), z = rand(-MAP + 200, MAP - 200);
      if (!this.rocks.some((r) => Math.hypot(r.x - x, r.z - z) < r.r + 6)) {
        const g = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), toon(0xc89a4a));
        g.add(box);
        const cross1 = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.8, 0.8), glow(0xff3a3a));
        const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.1, 0.8), glow(0xff3a3a));
        cross1.position.z = cross2.position.z = 1.52;
        g.add(cross1, cross2);
        g.position.set(x, hills(x, z) + 2, z);
        this.scene.add(g);
        this.crates.push({ g, pos: g.position.clone() });
      }
    }
    for (const c of [...this.crates]) {
      c.g.rotation.y += dt;
      c.g.position.y = c.pos.y + Math.sin(performance.now() / 300) * 0.4;
      const me = this.me;
      if (me && me.pos.distanceTo(c.pos) < 6) {
        me.hp = Math.min(me.max, me.hp + me.max * 0.5);
        this.scene.remove(c.g);
        this.crates.splice(this.crates.indexOf(c), 1);
        this.toast("🔧 Repaired!", 1.2);
        this.sound("repair");
      }
    }
  }

  private updateCamera(dt: number) {
    const cam = this.camera;
    const me = this.me;
    if (me) {
      const dir = new THREE.Vector3(Math.sin(me.tYaw), 0, Math.cos(me.tYaw));
      const want = me.pos.clone().addScaledVector(dir, -18 * me.kind.size).add(new THREE.Vector3(0, 8 + me.pitch * 10, 0));
      want.y = Math.max(want.y, hills(want.x, want.z) + 3);
      cam.position.lerp(want, 1 - Math.exp(-dt * 8));
      if (this.shake > 0) {
        this.shake = Math.max(0, this.shake - dt * 2.5);
        cam.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.shake * 0.6));
      }
      cam.lookAt(me.pos.clone().addScaledVector(dir, 30).add(new THREE.Vector3(0, 3 + me.pitch * 30, 0)));
    } else {
      const t = performance.now() / 2500;
      cam.position.lerp(new THREE.Vector3(this.lastPos.x + Math.cos(t) * 30, this.lastPos.y + 16, this.lastPos.z + Math.sin(t) * 30), 1 - Math.exp(-dt * 3));
      cam.lookAt(this.lastPos);
    }
  }

  private updateUi(dt: number) {
    const playing = this.mode === "play";
    const me = this.me;
    for (const el of [this.ui.hud, this.ui.teams, this.ui.radar]) el.style.display = playing ? "block" : "none";
    for (const el of [this.ui.bars, this.ui.cross]) el.style.display = playing && me ? "block" : "none";
    if (!playing || !me) this.ui.arrow.style.display = "none";
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.ui.toast.style.display = "none"; }
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.ui.flash.style.opacity = String(Math.min(1, this.hurtFlash * 2.5 + (me && playing && me.hp < me.max * 0.25 ? 0.35 : 0)));
    if (!playing) return;
    const alive = new Set(this.drivable().map((t) => t.slot));
    let row = "";
    for (let n = 1; n <= FLYABLE; n++) {
      const bg = me?.slot === n ? "#ffd23a" : alive.has(n) ? "#2a5ad8" : "#555";
      row += `<span style="display:inline-block;width:24px;height:24px;line-height:24px;margin-left:3px;border-radius:6px;font-size:16px;text-align:center;background:${bg};color:${me?.slot === n ? "#000" : alive.has(n) ? "#fff" : "#999"}">${n}</span>`;
    }
    this.ui.teams.innerHTML = `<span style="color:#7ab8ff">🟦 Your team: ${this.team(0).length}</span><br><span style="color:#ff8a7a">🟥 Enemies: ${this.team(1).length}</span>` +
      `<div style="font-size:14px;margin-top:4px">Your tanks (press 1-9):</div><div>${row}</div><div style="font-size:13px;letter-spacing:9px;margin-right:-6px">${Array.from({ length: FLYABLE }, (_, i) => this.slotTank(i + 1).emoji).join("")}</div>`;
    this.ui.hud.innerHTML = `🪖 Battle ${this.battle} · ${DIFFS[this.diff].emoji} ${DIFFS[this.diff].name} · ⭐ ${this.score}<br>💥 You destroyed: ${this.kills}` +
      (me ? `<br><small>Driving: ${me.name} · ${me.kind.emoji} ${me.kind.name}</small>` : "<br><small>Jumping into another tank...</small>");
    this.drawRadar();
    if (!me) return;
    const w = window.innerWidth, h = window.innerHeight;
    const v = this.aimPoint.clone().project(this.camera);
    this.ui.cross.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
    this.ui.cross.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
    const bar = (frac: number, color: string) => `<div style="height:16px;background:rgba(0,0,0,0.5);border:2px solid #fff;border-radius:8px;overflow:hidden;margin:2px 0 8px"><div style="height:100%;width:${Math.max(0, Math.min(1, frac)) * 100}%;background:${color}"></div></div>`;
    const full = me.kind.reload * this.up.reload;
    this.ui.bars.innerHTML = `❤️ Armor ${Math.ceil(me.hp)}/${me.max}${bar(me.hp / me.max, me.hp < me.max * 0.3 ? "#ff3a3a" : "#4ad84a")}` +
      `💥 Cannon ${me.reload <= 0 ? "READY!" : "loading..."}${bar(1 - Math.max(0, me.reload) / full, me.reload <= 0 ? "#ffd23a" : "#aa8a3a")}`;
    // Arrow to the nearest enemy when it's off screen.
    let near: Tank | null = null, nd = Infinity;
    for (const t of this.tanks) if (t.team === 1) { const d = t.pos.distanceTo(me.pos); if (d < nd) { nd = d; near = t; } }
    if (near) {
      const s = near.pos.clone().project(this.camera);
      const sx = (s.x * 0.5 + 0.5) * w, sy = (-s.y * 0.5 + 0.5) * h, behind = s.z > 1;
      if (behind || sx < 0 || sx > w || sy < 0 || sy > h) {
        let dx = sx - w / 2, dy = sy - h / 2;
        if (behind) { dx = -dx; dy = -dy; }
        const a = Math.atan2(dy, dx);
        Object.assign(this.ui.arrow.style, { display: "block", left: `${w / 2 + Math.cos(a) * Math.min(w, h) * 0.38 - 15}px`, top: `${h / 2 + Math.sin(a) * Math.min(w, h) * 0.38 - 20}px`, transform: `rotate(${a}rad)` });
      } else this.ui.arrow.style.display = "none";
    } else this.ui.arrow.style.display = "none";
  }
  private drawRadar() {
    const g = this.ui.radar.getContext("2d")!;
    const R = 85, range = 500;
    g.clearRect(0, 0, 170, 170);
    g.fillStyle = "rgba(20,40,10,0.65)";
    g.strokeStyle = "#aaff7a";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(R, R, R - 2, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    const yaw = this.me ? this.me.tYaw : 0, at = this.lastPos;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
    const dot = (p: THREE.Vector3, color: string, size: number) => {
      const dx = p.x - at.x, dz = p.z - at.z;
      let lx = (dx * rx + dz * rz) / range, ly = (dx * fx + dz * fz) / range;
      const l = Math.hypot(lx, ly);
      if (l > 0.95) { lx *= 0.95 / l; ly *= 0.95 / l; }
      g.fillStyle = color;
      g.beginPath();
      g.arc(R + lx * (R - 4), R - ly * (R - 4), size, 0, Math.PI * 2);
      g.fill();
    };
    for (const c of this.crates) dot(c.pos, "#ffffff", 3);
    for (const t of this.tanks) if (t !== this.me) dot(t.pos, t.team === 1 ? "#ff3a3a" : t.slot > 0 ? "#ffd23a" : "#5aa8ff", t.slot > 0 ? 4 : 3);
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(R, R - 8);
    g.lineTo(R - 6, R + 6);
    g.lineTo(R + 6, R + 6);
    g.fill();
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
