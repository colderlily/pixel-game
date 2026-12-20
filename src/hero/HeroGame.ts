// Hero City: be a flying superhero in a big 3D city. Punch robots, blast them with laser eyes,
// stop robber cars, rescue people from burning buildings, and beat the giant Mega Bot.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// --- Heroes you can be ------------------------------------------------------------------------
interface HeroDef { id: string; name: string; emoji: string; desc: string; suit: number; cape: number; trim: number; hp: number; fly: number; punch: number; laser: number; heat: number; regen: number }
const HEROES: HeroDef[] = [
  { id: "nova", name: "Nova", emoji: "⭐", desc: "Good at everything", suit: 0x2a5ad8, cape: 0xd8283a, trim: 0xffd23a, hp: 100, fly: 1, punch: 1, laser: 1, heat: 1, regen: 0 },
  { id: "turbo", name: "Turbo", emoji: "⚡", desc: "Flies super fast", suit: 0xffc020, cape: 0x2a2a2a, trim: 0xd8283a, hp: 80, fly: 1.45, punch: 0.9, laser: 0.9, heat: 1, regen: 0 },
  { id: "titan", name: "Titan Max", emoji: "💪", desc: "Mega punches and tons of health", suit: 0x3a8a3a, cape: 0x6a2a8a, trim: 0xd8d8d8, hp: 170, fly: 0.85, punch: 1.8, laser: 0.7, heat: 1, regen: 0 },
  { id: "beam", name: "Beam", emoji: "🔴", desc: "The strongest laser eyes", suit: 0xd8283a, cape: 0x1a1a2a, trim: 0xffffff, hp: 90, fly: 1, punch: 0.8, laser: 1.8, heat: 0.6, regen: 0 },
  { id: "shadow", name: "Night Owl", emoji: "🌙", desc: "Super fast punches that dash far", suit: 0x2a2a3a, cape: 0x4a4a6a, trim: 0x8ae8ff, hp: 95, fly: 1.15, punch: 1.2, laser: 0.9, heat: 1, regen: 0 },
  { id: "queen", name: "Sky Queen", emoji: "👑", desc: "Heals herself while flying", suit: 0xe85ab8, cape: 0xffffff, trim: 0xffd23a, hp: 110, fly: 1.1, punch: 1, laser: 1, heat: 0.9, regen: 3 },
];
const DIFFS = [
  { name: "Really Easy", emoji: "🍼", color: "#5ad85a", k: 0.45 },
  { name: "Easy", emoji: "🙂", color: "#3aa8d8", k: 0.75 },
  { name: "Medium", emoji: "😐", color: "#8a8ad8", k: 0.9 },
  { name: "Hard", emoji: "😤", color: "#e8a030", k: 1.05 },
  { name: "Very Hard", emoji: "😈", color: "#d8483a", k: 1.35 },
  { name: "World Ending", emoji: "☠️", color: "#5a1a6a", k: 1.8 },
];
const CELL = 100; // one city block plus its road
const BLOCKS = 11;
const HALF = (CELL * BLOCKS) / 2; // the city goes from -HALF to +HALF
const ROAD = 20;
const HOSPITAL = new THREE.Vector3(0, 0, 0); // the big H pad in the middle park
const SAVE_KEY = "hero-city-save";
const DIFF_KEY = "hero-city-difficulty";
const BEST_KEY = "hero-city-best";
const HAZE = 0xcfe0f0;

interface Box { x0: number; x1: number; z0: number; z1: number; h: number }
interface Enemy { g: THREE.Group; kind: "drone" | "walker" | "boss"; pos: THREE.Vector3; vel: THREE.Vector3; hp: number; max: number; fireT: number; flash: number; tag: THREE.Sprite; bob: number }
interface Car { g: THREE.Group; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; robber: boolean; hp: number; stopped: number; tag: THREE.Sprite | null; flip: number }
interface Bolt { m: THREE.Mesh; pos: THREE.Vector3; vel: THREE.Vector3; dmg: number; life: number; big: boolean }
interface Fire { g: THREE.Group; pos: THREE.Vector3; person: THREE.Sprite; tag: THREE.Sprite; flames: THREE.Mesh[] }
interface Bit { m: THREE.Mesh; vel: THREE.Vector3; life: number; grow: number; fall: boolean }
interface Tasks { robots: number; robbers: number; rescues: number; boss: boolean }
interface Progress { hero: string; diff: number; day: number; score: number; pick?: boolean; up: Record<string, number> }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/** A floating emoji that shows through walls, so you can always find it. */
function marker(emoji: string, size = 0.05, bg = "rgba(0,0,0,0.55)"): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.beginPath();
  g.arc(48, 48, 44, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#fff";
  g.lineWidth = 5;
  g.stroke();
  g.font = "56px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(emoji, 48, 54);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, sizeAttenuation: false }));
  s.scale.set(size, size, 1);
  s.renderOrder = 6;
  return s;
}
function emojiSprite(emoji: string, size: number): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  g.font = "80px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(emoji, 48, 54);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  s.scale.set(size, size, 1);
  return s;
}

// --- Models -----------------------------------------------------------------------------------
function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
interface HeroRig { g: THREE.Group; body: THREE.Group; cape: THREE.Mesh; armL: THREE.Object3D; armR: THREE.Object3D; legs: THREE.Object3D[]; eyes: THREE.Object3D }
function buildHero(d: HeroDef): HeroRig {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const S = toon(d.suit), T = toon(d.trim), skin = toon(0xf2c8a0);
  put(new THREE.CapsuleGeometry(0.55, 1.1, 4, 10), S, 0, 1.9, 0, body);
  put(new THREE.CylinderGeometry(0.58, 0.58, 0.18, 12), T, 0, 1.35, 0, body);
  const emblem = put(new THREE.CircleGeometry(0.28, 12), T, 0, 2.2, 0.56, body);
  emblem.rotation.y = 0;
  const head = put(new THREE.SphereGeometry(0.45, 14, 12), skin, 0, 3.05, 0, body);
  put(new THREE.SphereGeometry(0.47, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x2a1a10), 0, 3.12, -0.04, body);
  put(new THREE.BoxGeometry(0.85, 0.22, 0.2), S, 0, 3.12, 0.38, body); // mask
  const eyes = new THREE.Group();
  eyes.position.set(0, 3.12, 0.45);
  for (const x of [-0.15, 0.15]) put(new THREE.SphereGeometry(0.07, 8, 6), glow(0xffffff), x, 0, 0.04, eyes);
  body.add(eyes);
  head.castShadow = true;
  const arm = (x: number) => {
    const a = new THREE.Group();
    a.position.set(x, 2.5, 0);
    put(new THREE.CapsuleGeometry(0.17, 0.9, 4, 8), S, 0, -0.55, 0, a);
    put(new THREE.SphereGeometry(0.22, 8, 6), T, 0, -1.15, 0, a);
    body.add(a);
    return a;
  };
  const armL = arm(-0.75), armR = arm(0.75);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.25, 0.25]) {
    const l = new THREE.Group();
    l.position.set(x, 1.3, 0);
    put(new THREE.CapsuleGeometry(0.2, 0.9, 4, 8), S, 0, -0.6, 0, l);
    put(new THREE.BoxGeometry(0.34, 0.3, 0.5), T, 0, -1.2, 0.08, l);
    body.add(l);
    legs.push(l);
  }
  const capeGeo = new THREE.PlaneGeometry(1.3, 2.4, 4, 8);
  capeGeo.translate(0, -1.2, 0);
  const cape = new THREE.Mesh(capeGeo, toon(d.cape, { side: THREE.DoubleSide }));
  cape.position.set(0, 2.65, -0.5);
  body.add(cape);
  return { g, body, cape, armL, armR, legs, eyes };
}
const robotCache = new Map<string, THREE.Group>();
function robotModel(kind: Enemy["kind"]): THREE.Group {
  let base = robotCache.get(kind);
  if (!base) {
    const r = new THREE.Group();
    const M = new THREE.MeshStandardMaterial({ color: kind === "boss" ? 0x5a5a6a : 0x8a8a98, metalness: 0.6, roughness: 0.4 });
    const D = new THREE.MeshStandardMaterial({ color: 0x2a2a35, metalness: 0.5, roughness: 0.5 });
    const eye = glow(0xff2a2a);
    if (kind === "drone") {
      put(new THREE.SphereGeometry(1.4, 14, 10), M, 0, 0, 0, r);
      put(new THREE.SphereGeometry(0.5, 10, 8), eye, 0, 0, 1.2, r);
      for (const s of [-1, 1]) {
        put(new THREE.BoxGeometry(1.6, 0.2, 0.6), D, s * 1.9, 0, 0, r);
        put(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 14), glow(0x8ae8ff, 0.5), s * 2.6, 0.2, 0, r);
      }
    } else {
      const s = kind === "boss" ? 1 : 1;
      put(new THREE.BoxGeometry(3 * s, 3.4 * s, 2 * s), M, 0, 5.2 * s, 0, r);
      put(new THREE.BoxGeometry(1.8 * s, 1.3 * s, 1.6 * s), M, 0, 7.6 * s, 0, r);
      put(new THREE.BoxGeometry(1.4 * s, 0.3 * s, 0.2 * s), eye, 0, 7.7 * s, 0.82 * s, r);
      put(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), D, 0.5, 8.8, 0, r);
      put(new THREE.SphereGeometry(0.2, 8, 6), eye, 0.5, 9.4, 0, r);
      for (const x of [-1, 1]) {
        put(new THREE.BoxGeometry(0.9, 3.5, 0.9), D, x * 0.8, 1.75, 0, r);
        put(new THREE.BoxGeometry(1.2, 0.5, 1.6), M, x * 0.8, 0.25, 0.2, r);
        put(new THREE.BoxGeometry(0.8, 3, 0.8), D, x * 2, 4.8, 0, r);
        put(new THREE.CylinderGeometry(0.45, 0.45, 1, 10), D, x * 2, 3, 0.4, r).rotation.x = Math.PI / 2;
      }
      put(new THREE.CircleGeometry(0.6, 12), glow(0x8ae8ff), 0, 5.6, 1.01, r);
    }
    base = bake(r);
    robotCache.set(kind, base);
  }
  const g = new THREE.Group();
  const inner = base.clone();
  if (kind === "boss") inner.scale.setScalar(4.5);
  g.add(inner);
  return g;
}
const carCache = new Map<number, THREE.Group>();
function carModel(color: number): THREE.Group {
  let base = carCache.get(color);
  if (!base) {
    const c = new THREE.Group();
    const B = new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.35 });
    put(new THREE.BoxGeometry(2.6, 1, 5), B, 0, 0.9, 0, c);
    put(new THREE.BoxGeometry(2.2, 0.9, 2.6), B, 0, 1.8, -0.3, c);
    put(new THREE.BoxGeometry(2.25, 0.7, 2.4), new THREE.MeshStandardMaterial({ color: 0x2a3a4a, metalness: 0.8, roughness: 0.1 }), 0, 1.85, -0.3, c);
    for (const x of [-1.2, 1.2]) for (const z of [-1.6, 1.6]) put(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 10), toon(0x1a1a1a), x, 0.45, z, c).rotation.z = Math.PI / 2;
    put(new THREE.BoxGeometry(2, 0.3, 0.1), glow(0xffffcc), 0, 1, 2.52, c);
    base = bake(c);
    carCache.set(color, base);
  }
  const g = new THREE.Group();
  g.add(base.clone());
  return g;
}

const BOLT_GEO = new THREE.SphereGeometry(0.5, 8, 6);
const BIT_GEO = new THREE.SphereGeometry(1, 6, 4);
const BOOM_MATS = [glow(0xffe040, 0.95), glow(0xff8a2a, 0.9), glow(0xff3a1a, 0.85), glow(0x3a3a3a, 0.6)];
const SPARK_MAT = glow(0x8ae8ff, 0.9);
const SMOKE_MAT = glow(0x666666, 0.5);
const FIRE_MATS = [glow(0xff6a1a, 0.9), glow(0xffc020, 0.85)];
const MAX_BITS = 700;

// --- The game --------------------------------------------------------------------------------
export class HeroGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(70, 1, 0.3, 3000);
  private last = performance.now();
  private keys = new Set<string>();
  private mouseL = false;
  private mouseR = false;
  private audio: AudioContext | null = null;
  private mode: "title" | "play" | "pick" | "ko" | "dead" = "title";
  private paused = false;
  private def = HEROES[0];
  private diff = 1;

  private boxes: Box[] = [];
  private hero!: HeroRig;
  private pos = new THREE.Vector3(0, 3, 30);
  private vel = new THREE.Vector3();
  private yaw = Math.PI;
  private pitch = -0.15;
  private hp = 100;
  private heat = 0;
  private overheat = false;
  private punchT = 0;
  private slamT = 0;
  private dashT = 0;
  private hurtFlash = 0;
  private shake = 0;
  private carrying: Fire | null = null;
  private beam!: THREE.Mesh;
  private koT = 0;

  private enemies: Enemy[] = [];
  private cars: Car[] = [];
  private bolts: Bolt[] = [];
  private fires: Fire[] = [];
  private bits: Bit[] = [];
  private hospitalTag!: THREE.Sprite;

  private day = 0;
  private score = 0;
  private dayScore = 0;
  private best = 0;
  private need: Tasks = { robots: 0, robbers: 0, rescues: 0, boss: false };
  private done: Tasks = { robots: 0, robbers: 0, rescues: 0, boss: false };
  private spawned = { robots: 0, robbers: 0, rescues: 0, boss: false };
  private spawnT = 0;
  private winT = 0;
  private up = { hp: 0, punch: 1, laser: 1, fly: 1, slam: 1, regen: 0 };
  private toastT = 0;
  private ui = {} as { hud: HTMLDivElement; tasks: HTMLDivElement; bars: HTMLDivElement; cross: HTMLDivElement; toast: HTMLDivElement; menu: HTMLDivElement; flash: HTMLDivElement; bossBar: HTMLDivElement };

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
    this.scene.fog = new THREE.Fog(HAZE, 250, 1100);
    this.scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x5a5a4a, 1.3));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
    sun.position.set(300, 500, 200);
    this.scene.add(sun);
    this.buildCity();
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), glow(0xff3a2a, 0.85));
    this.beam.visible = false;
    this.scene.add(this.beam);
    this.hospitalTag = marker("🏥", 0.05, "rgba(255,255,255,0.8)");
    this.hospitalTag.position.set(HOSPITAL.x, 14, HOSPITAL.z);
    this.hospitalTag.visible = false;
    this.scene.add(this.hospitalTag);
    this.buildUi();
    this.bindInput();
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }
  private get k() { return DIFFS[this.diff].k; }
  private get maxHp() { return this.def.hp + this.up.hp; }

  // --- The city ---
  private windowTex(): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f0f0f0";
    g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = Math.random() < 0.2 ? "#ffe8a0" : "#4a6a8a";
      g.fillRect(x * 32 + 6, y * 32 + 7, 20, 18);
      g.fillStyle = "rgba(255,255,255,0.35)";
      g.fillRect(x * 32 + 6, y * 32 + 7, 8, 18);
    }
    g.fillStyle = "#d8d8d8";
    g.fillRect(0, 0, 3, 3);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  private buildCity() {
    const s = this.scene;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x2a6ad8) }, bottom: { value: new THREE.Color(HAZE) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.5 + 0.02, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.6)), 1.0); }",
    }));
    s.add(sky);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), toon(0x5a9a4a));
    grass.position.y = -0.05;
    s.add(grass);
    // Roads with yellow lines.
    const roads = new THREE.Group();
    const asphalt = toon(0x3a3a40), line = glow(0xffd23a);
    for (let i = 0; i <= BLOCKS; i++) {
      const c = -HALF + i * CELL;
      put(new THREE.PlaneGeometry(ROAD, HALF * 2 + ROAD).rotateX(-Math.PI / 2), asphalt, c, 0.02, 0, roads);
      put(new THREE.PlaneGeometry(HALF * 2 + ROAD, ROAD).rotateX(-Math.PI / 2), asphalt, 0, 0.03, c, roads);
      for (let j = -HALF; j < HALF; j += 12) {
        put(new THREE.PlaneGeometry(0.6, 5).rotateX(-Math.PI / 2), line, c, 0.06, j, roads);
        put(new THREE.PlaneGeometry(5, 0.6).rotateX(-Math.PI / 2), line, j, 0.07, c, roads);
      }
    }
    s.add(bake(roads));
    // Buildings: tall in the middle of town, shorter at the edges.
    const tex = this.windowTex();
    const geos: THREE.BufferGeometry[] = [];
    const trees = new THREE.Group();
    const colors = [0xd8d0c0, 0xb8c8d8, 0xc8a890, 0xa8b8a8, 0xe0d8e8, 0x9aa8b8, 0xd8b8a0];
    const col = new THREE.Color();
    for (let bx = 0; bx < BLOCKS; bx++) for (let bz = 0; bz < BLOCKS; bz++) {
      const cx = -HALF + bx * CELL + CELL / 2, cz = -HALF + bz * CELL + CELL / 2;
      const inner = CELL - ROAD - 6;
      // The middle block is a park with the hospital pad.
      if (bx === Math.floor(BLOCKS / 2) && bz === Math.floor(BLOCKS / 2)) {
        const pad = put(new THREE.CircleGeometry(14, 32).rotateX(-Math.PI / 2), toon(0xffffff), cx, 0.1, cz, trees);
        pad.receiveShadow = true;
        put(new THREE.PlaneGeometry(3, 14).rotateX(-Math.PI / 2), toon(0xd8283a), cx - 4, 0.15, cz, trees);
        put(new THREE.PlaneGeometry(3, 14).rotateX(-Math.PI / 2), toon(0xd8283a), cx + 4, 0.15, cz, trees);
        put(new THREE.PlaneGeometry(8, 3).rotateX(-Math.PI / 2), toon(0xd8283a), cx, 0.16, cz, trees);
        HOSPITAL.set(cx, 0, cz);
        continue;
      }
      if (Math.random() < 0.12) {
        // A little park.
        for (let t = 0; t < 8; t++) {
          const tx = cx + rand(-inner / 2, inner / 2), tz = cz + rand(-inner / 2, inner / 2);
          put(new THREE.CylinderGeometry(0.5, 0.7, 4, 6), toon(0x6a4a2a), tx, 2, tz, trees);
          put(new THREE.SphereGeometry(3.2, 8, 6), toon(pick([0x3a8a3a, 0x4a9a3a])), tx, 6, tz, trees);
        }
        continue;
      }
      const fromMid = Math.hypot(cx, cz) / HALF;
      const split = Math.random() < 0.6 ? 2 : 1;
      const w = inner / split - (split > 1 ? 3 : 0);
      for (let i = 0; i < split; i++) for (let j = 0; j < split; j++) {
        const x = cx - inner / 2 + w / 2 + i * (w + 6), z = cz - inner / 2 + w / 2 + j * (w + 6);
        const h = Math.max(12, (1 - fromMid * 0.75) * rand(30, 130));
        const bw = w * rand(0.8, 1), bd = w * rand(0.8, 1);
        const geo = new THREE.BoxGeometry(bw, h, bd);
        // Stretch the window pattern so windows stay the same size on every building.
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        const sizes = [[bd, h], [bd, h], [0, 0], [0, 0], [bw, h], [bw, h]];
        for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
          const idx = f * 4 + v;
          uv.setXY(idx, uv.getX(idx) * sizes[f][0] / 12, uv.getY(idx) * sizes[f][1] / 10);
        }
        geo.translate(x, h / 2, z);
        col.setHex(pick(colors));
        const cols: number[] = [];
        for (let v = 0; v < geo.attributes.position.count; v++) cols.push(col.r, col.g, col.b);
        geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
        geos.push(geo);
        this.boxes.push({ x0: x - bw / 2, x1: x + bw / 2, z0: z - bd / 2, z1: z + bd / 2, h });
        // A roof edge.
        put(new THREE.BoxGeometry(bw + 0.6, 0.8, bd + 0.6), toon(0x5a5a62), x, h + 0.4, z, trees);
        if (Math.random() < 0.3) put(new THREE.BoxGeometry(3, 2, 3), toon(0x8a8a92), x + rand(-bw / 4, bw / 4), h + 1.8, z + rand(-bd / 4, bd / 4), trees);
      }
    }
    s.add(new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.75, metalness: 0.1 })));
    s.add(bake(trees));
  }
  /** The top of whatever is under this spot (a roof, or the ground). */
  private floorAt(x: number, z: number): number {
    for (const b of this.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b.h + 0.8;
    return 0;
  }
  private insideBuilding(p: THREE.Vector3, pad = 0): Box | null {
    for (const b of this.boxes) if (p.x > b.x0 - pad && p.x < b.x1 + pad && p.z > b.z0 - pad && p.z < b.z1 + pad && p.y < b.h) return b;
    return null;
  }
  private roadPoint(): { pos: THREE.Vector3; dir: THREE.Vector3 } {
    const i = Math.floor(rand(0, BLOCKS + 1));
    const along = rand(-HALF, HALF);
    const side = Math.random() < 0.5 ? -1 : 1;
    if (Math.random() < 0.5) return { pos: new THREE.Vector3(-HALF + i * CELL + side * 4, 0, along), dir: new THREE.Vector3(0, 0, side) };
    return { pos: new THREE.Vector3(along, 0, -HALF + i * CELL - side * 4), dir: new THREE.Vector3(side, 0, 0) };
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
    this.ui.tasks = this.div({ position: "fixed", right: "14px", top: "12px", fontSize: "20px", fontWeight: "900", textShadow: sh, background: "rgba(0,0,0,0.35)", padding: "10px 16px", borderRadius: "14px", lineHeight: "1.6" });
    this.ui.bars = this.div({ position: "fixed", left: "14px", bottom: "14px", width: "290px", fontSize: "16px", fontWeight: "900", textShadow: sh });
    this.ui.bossBar = this.div({ position: "fixed", left: "50%", bottom: "20px", transform: "translateX(-50%)", width: "420px", fontSize: "18px", fontWeight: "900", textShadow: sh, textAlign: "center", display: "none" });
    this.ui.cross = this.div({ position: "fixed", left: "50%", top: "45%", width: "8px", height: "8px", marginLeft: "-4px", marginTop: "-4px", background: "#fff", borderRadius: "50%", boxShadow: "0 0 4px #000", pointerEvents: "none" });
    this.ui.toast = this.div({ position: "fixed", left: "50%", top: "14px", transform: "translateX(-50%)", fontSize: "25px", fontWeight: "900", textShadow: sh, background: "rgba(42,90,216,0.88)", padding: "10px 22px", borderRadius: "16px", border: "3px solid #fff", display: "none", textAlign: "center" });
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "safe center", flexDirection: "column", gap: "12px", background: "rgba(20,25,50,0.6)", overflowY: "auto", padding: "16px 0" });
  }
  private toast(msg: string, secs = 2.5) {
    this.ui.toast.innerHTML = msg;
    this.ui.toast.style.display = "block";
    this.toastT = secs;
  }
  private button(label: string, color: string, parent: HTMLElement, onClick: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, { fontFamily: "inherit", fontSize: "21px", fontWeight: "900", color: "#fff", background: color, border: "3px solid #fff", borderRadius: "14px", padding: "11px 20px", cursor: "pointer", boxShadow: "0 4px 10px rgba(0,0,0,0.3)", textShadow: "0 1px 3px #000" });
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

  private clearCity() {
    for (const e of this.enemies) this.scene.remove(e.g);
    for (const c of this.cars) this.scene.remove(c.g);
    for (const b of this.bolts) this.scene.remove(b.m);
    for (const f of this.fires) this.scene.remove(f.g);
    for (const b of this.bits) this.scene.remove(b.m);
    this.enemies = [];
    this.cars = [];
    this.bolts = [];
    this.fires = [];
    this.bits = [];
    this.carrying = null;
    this.beam.visible = false;
    this.hospitalTag.visible = false;
  }
  private setHero(d: HeroDef) {
    this.def = d;
    if (this.hero) this.scene.remove(this.hero.g);
    this.hero = buildHero(d);
    this.scene.add(this.hero.g);
  }

  private showTitle() {
    this.mode = "title";
    this.clearCity();
    this.setHero(this.def);
    this.pos.set(HOSPITAL.x, 40, HOSPITAL.z + 30);
    const m = this.openMenu();
    this.div({ fontSize: "62px", fontWeight: "900", textShadow: "0 4px 0 #d8283a, 0 8px 16px rgba(0,0,0,0.5)" }, m, "🦸 Hero City");
    const saved = this.loadProgress();
    if (saved) {
      const h = HEROES.find((x) => x.id === saved.hero)!;
      const d = DIFFS[saved.diff] ?? DIFFS[1];
      this.button(`▶ Continue your saved game<div style="font-size:15px;font-weight:normal">${h.emoji} ${h.name} · ${d.emoji} ${d.name} · ${saved.pick ? `Saved day ${saved.day}!` : `Day ${saved.day}`} · ⭐ ${saved.score}</div>`, "#3aa84a", m, () => this.continueGame(saved));
    }
    this.div({ fontSize: "19px", maxWidth: "780px", textAlign: "center", lineHeight: "1.55", background: "rgba(0,0,0,0.35)", padding: "12px 20px", borderRadius: "16px" }, m,
      "Robots are attacking the city! Fly around and save the day: <b>beat the robots 🤖</b>, <b>stop the robbers 🚗💰</b>, and <b>rescue people from fires 🔥</b>. Every few days the giant <b>Mega Bot</b> attacks!<br><br>" +
      "🖱️ <b>Mouse</b> looks around (click to grab it) · <b>W/A/S/D</b> fly · <b>Space</b> up · <b>Ctrl</b> or <b>C</b> down · 💨 <b>Shift</b> fly fast<br>" +
      "👊 <b>Left click</b> super punch · 🔴 <b>Right click</b> or <b>F</b> laser eyes · 💥 <b>Q</b> ground slam · 🙋 <b>E</b> grab a person · ⏸️ <b>Esc</b> pause");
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
    this.div({ fontSize: "21px", fontWeight: "900" }, m, "Pick your hero:");
    const row = this.div({ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center", maxWidth: "860px" }, m);
    for (const d of HEROES) {
      const hex = `#${d.suit.toString(16).padStart(6, "0")}`;
      const b = this.button(`<div style="font-size:32px">${d.emoji}</div>${d.name}<div style="font-size:13px;font-weight:normal">${d.desc}</div><div style="font-size:13px;font-weight:normal;margin-top:4px">❤️ ${d.hp} · 👊 ${d.punch}x · 🔴 ${d.laser}x</div>`, hex, row, () => this.start(d));
      Object.assign(b.style, { width: "190px", padding: "8px 10px", fontSize: "19px" });
      b.onmouseenter = () => this.setHero(d);
    }
    if (this.best) this.div({ fontSize: "19px", fontWeight: "900" }, m, `🏆 Best score: ${this.best}`);
    this.button("⬅ All games", "#4a6a8a", m, () => (location.search = ""));
  }

  private start(d: HeroDef, go = true) {
    this.setHero(d);
    this.up = { hp: 0, punch: 1, laser: 1, fly: 1, slam: 1, regen: 0 };
    this.day = 0;
    this.score = 0;
    this.closeMenu();
    if (go) this.startDay();
  }
  private startDay() {
    this.clearCity();
    this.day++;
    const d = this.day;
    this.need = { robots: 4 + d * 2, robbers: 1 + Math.floor(d / 2), rescues: 1 + Math.floor(d / 3), boss: d % 3 === 0 };
    this.done = { robots: 0, robbers: 0, rescues: 0, boss: false };
    this.spawned = { robots: 0, robbers: 0, rescues: 0, boss: false };
    this.hp = this.maxHp;
    this.heat = 0;
    this.overheat = false;
    this.pos.set(HOSPITAL.x, 6, HOSPITAL.z + 20);
    this.vel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.spawnT = 1;
    this.winT = 0;
    // Regular cars driving around town.
    for (let i = 0; i < 24; i++) this.addCar(false);
    this.dayScore = this.score;
    this.saveProgress();
    this.mode = "play";
    this.paused = false;
    this.last = performance.now();
    this.renderer.domElement.requestPointerLock?.();
    this.toast(this.need.boss ? `⚠️ Day ${d}: THE MEGA BOT IS COMING! ⚠️` : `🦸 Day ${d}: the city needs you!`, 3);
    this.sound(this.need.boss ? "alarm" : "power");
  }

  private showPause() {
    this.paused = true;
    const m = this.openMenu();
    this.div({ fontSize: "54px", fontWeight: "900" }, m, "⏸️ Paused");
    const row = this.div({ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, m);
    this.button("▶ Keep saving the day", "#3aa84a", row, () => this.resume());
    this.button("💾 Save", "#2a8ad8", row, () => { this.saveProgress(); this.showPause(); this.toast(`💾 Saved! You can keep going from Day ${this.day} any time.`); });
    this.button("🔄 Start over", "#d8a03a", row, () => this.start(this.def));
    this.button("🏠 Title screen", "#d8483a", row, () => { this.saveProgress(); this.showTitle(); });
    this.div({ fontSize: "16px", opacity: "0.85" }, m, "💾 Your game also saves by itself at the start of every day.");
  }
  private resume() {
    this.paused = false;
    this.closeMenu();
    this.last = performance.now();
    this.renderer.domElement.requestPointerLock?.();
  }
  private saveProgress(pick = false) {
    if (!this.day) return;
    const p: Progress = { hero: this.def.id, diff: this.diff, day: this.day, score: this.dayScore, pick, up: { ...this.up } };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(p)); } catch { /* can't save */ }
  }
  private loadProgress(): Progress | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as Progress;
      return HEROES.some((h) => h.id === p.hero) && p.day > 0 ? p : null;
    } catch { return null; }
  }
  private continueGame(p: Progress) {
    this.start(HEROES.find((h) => h.id === p.hero)!, false);
    this.diff = Math.min(DIFFS.length - 1, Math.max(0, p.diff));
    Object.assign(this.up, p.up);
    this.score = this.dayScore = p.score;
    if (p.pick) {
      this.day = p.day;
      this.showPick();
      return;
    }
    this.day = p.day - 1;
    this.startDay();
    this.toast(`💾 Welcome back! Day ${p.day} · ⭐ ${p.score}`, 3);
  }
  private showPick() {
    this.mode = "pick";
    const m = this.openMenu();
    this.div({ fontSize: "50px", fontWeight: "900" }, m, `🏆 Day ${this.day}: city saved!`);
    this.div({ fontSize: "22px" }, m, "Pick a new super power upgrade:");
    const ups = [
      { emoji: "❤️", name: "Super tough", desc: "+30 health", apply: () => (this.up.hp += 30) },
      { emoji: "👊", name: "Mega punch", desc: "Punches 30% stronger", apply: () => (this.up.punch *= 1.3) },
      { emoji: "🔴", name: "Hotter lasers", desc: "Laser eyes 30% stronger", apply: () => (this.up.laser *= 1.3) },
      { emoji: "💨", name: "Super speed", desc: "Fly 15% faster", apply: () => (this.up.fly *= 1.15) },
      { emoji: "💥", name: "Bigger slam", desc: "Ground slam is bigger and recharges faster", apply: () => (this.up.slam *= 1.3) },
      { emoji: "💚", name: "Healing power", desc: "Slowly heal while you fly", apply: () => (this.up.regen += 2) },
    ].sort(() => Math.random() - 0.5).slice(0, 3);
    const row = this.div({ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }, m);
    for (const u of ups) {
      const b = this.button(`<div style="font-size:44px">${u.emoji}</div>${u.name}<div style="font-size:16px;font-weight:normal">${u.desc}</div>`, "#2a5ad8", row, () => {
        u.apply();
        this.closeMenu();
        this.startDay();
      });
      b.style.width = "210px";
    }
    this.button("🏠 Take a break: save and go to the title screen", "#6a6a7a", m, () => {
      this.dayScore = this.score;
      this.saveProgress(true);
      this.showTitle();
    });
  }
  private showKO() {
    this.mode = "dead";
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem(BEST_KEY, String(this.best)); } catch { /* ignore */ }
    }
    const m = this.openMenu();
    this.div({ fontSize: "54px", fontWeight: "900" }, m, "😵 You got knocked out!");
    this.div({ fontSize: "23px", textAlign: "center", lineHeight: "1.6", background: "rgba(0,0,0,0.35)", padding: "12px 22px", borderRadius: "16px" }, m,
      `You made it to day <b>${this.day}</b>.<br>⭐ Score: <b>${this.score}</b><br>🏆 Best: <b>${this.best}</b>`);
    const row = this.div({ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, m);
    this.button(`🔄 Try day ${this.day} again`, "#3aa84a", row, () => { const p = this.loadProgress(); if (p) this.continueGame({ ...p, pick: false }); else this.start(this.def); });
    this.button("🏠 Title screen", "#4a6a8a", row, () => this.showTitle());
  }

  // --- Spawning ---
  private spawnRobot(kind: Enemy["kind"]) {
    const a = rand(0, Math.PI * 2), d = kind === "boss" ? 300 : rand(120, 260);
    const x = THREE.MathUtils.clamp(this.pos.x + Math.cos(a) * d, -HALF, HALF), z = THREE.MathUtils.clamp(this.pos.z + Math.sin(a) * d, -HALF, HALF);
    const g = robotModel(kind);
    const pos = new THREE.Vector3(x, kind === "drone" ? rand(25, 70) : 0, z);
    if (kind !== "drone") {
      // Walkers stand on the street, not inside buildings.
      const rp = this.roadPoint();
      pos.set(rp.pos.x, 0, rp.pos.z);
    }
    g.position.copy(pos);
    this.scene.add(g);
    const k = this.k;
    const max = kind === "boss" ? 1200 * (0.6 + 0.4 * k) + this.day * 60 : kind === "walker" ? 90 * (0.6 + 0.4 * k) : 35 * (0.6 + 0.4 * k);
    const tag = marker(kind === "boss" ? "👾" : "🤖", kind === "boss" ? 0.06 : 0.035);
    tag.position.y = kind === "boss" ? 48 : kind === "walker" ? 11 : 3.5;
    g.add(tag);
    this.enemies.push({ g, kind, pos, vel: new THREE.Vector3(), hp: max, max, fireT: rand(1.5, 3), flash: 0, tag, bob: rand(0, 6) });
  }
  private addCar(robber: boolean) {
    const rp = this.roadPoint();
    if (robber) {
      // Robbers start far away from you.
      for (let i = 0; i < 6 && rp.pos.distanceTo(this.pos) < 200; i++) Object.assign(rp, this.roadPoint());
    }
    const g = carModel(robber ? 0x1a1a1a : pick([0xd8283a, 0x2a5ad8, 0xf0f0f0, 0x3aa84a, 0xffc020, 0x8a8a92]));
    let tag: THREE.Sprite | null = null;
    if (robber) {
      tag = marker("💰", 0.04, "rgba(216,40,58,0.8)");
      tag.position.y = 5;
      g.add(tag);
      const siren = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 0.5), glow(0xff2a2a));
      siren.position.y = 2.45;
      g.add(siren);
    }
    g.position.copy(rp.pos);
    g.lookAt(rp.pos.clone().add(rp.dir));
    this.scene.add(g);
    this.cars.push({ g, pos: rp.pos.clone(), dir: rp.dir.clone(), speed: robber ? 30 + this.k * 8 : rand(12, 20), robber, hp: robber ? 25 : 10, stopped: 0, tag, flip: 0 });
  }
  private startFire() {
    // Pick a tall building near-ish and set a window on fire with someone waiting to be saved.
    const options = this.boxes.filter((b) => b.h > 30);
    const b = pick(options);
    const side = Math.floor(rand(0, 4));
    const y = rand(b.h * 0.4, b.h * 0.85);
    const p = new THREE.Vector3((b.x0 + b.x1) / 2, y, (b.z0 + b.z1) / 2);
    if (side === 0) p.x = b.x1 + 1.5;
    else if (side === 1) p.x = b.x0 - 1.5;
    else if (side === 2) p.z = b.z1 + 1.5;
    else p.z = b.z0 - 1.5;
    const g = new THREE.Group();
    g.position.copy(p);
    const flames: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(rand(1, 1.8), rand(3, 5), 6), pick(FIRE_MATS));
      f.position.set(rand(-3, 3), rand(-1, 2), rand(-3, 3) * 0);
      g.add(f);
      flames.push(f);
    }
    const person = emojiSprite("🙋", 3);
    person.position.set(0, 1, 0);
    g.add(person);
    const tag = marker("🔥", 0.045, "rgba(255,120,20,0.85)");
    tag.position.y = 6;
    g.add(tag);
    this.scene.add(g);
    this.fires.push({ g, pos: p, person, tag, flames });
  }

  // --- Input ---
  private bindInput() {
    const c = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      this.wakeAudio();
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ControlLeft"].includes(e.code)) e.preventDefault();
      if (this.mode !== "play") return;
      if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
        if (this.paused) this.resume();
        else this.showPause();
        return;
      }
      if (this.paused || e.repeat) return;
      if (e.code === "KeyQ") this.slam();
      if (e.code === "KeyE") this.grab();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouseL = this.mouseR = false; });
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("mousedown", (e) => {
      this.wakeAudio();
      if (this.mode !== "play" || this.paused) return;
      if (!document.pointerLockElement) { c.requestPointerLock?.(); return; }
      if (e.button === 0) { this.mouseL = true; this.punch(); }
      if (e.button === 2) this.mouseR = true;
    });
    window.addEventListener("mouseup", (e) => { if (e.button === 0) this.mouseL = false; if (e.button === 2) this.mouseR = false; });
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement !== c || this.mode !== "play" || this.paused) return;
      this.yaw -= e.movementX * 0.0025;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022, -1.3, 1.1);
    });
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement && this.mode === "play" && !this.paused) this.showPause();
    });
  }
  private look(): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  // --- Super powers ---
  private punch() {
    if (this.punchT > 0 || this.koT > 0) return;
    this.punchT = this.def.id === "shadow" ? 0.22 : 0.35;
    this.dashT = this.def.id === "shadow" ? 0.25 : 0.15;
    const dir = this.look();
    this.vel.addScaledVector(dir, this.def.id === "shadow" ? 70 : 45);
    this.sound("whoosh");
    this.punchSwing = 0.25;
  }
  private punchSwing = 0;
  private punchHit() {
    // Hit anything right in front of your fist.
    const dir = this.look();
    const fist = this.pos.clone().add(new THREE.Vector3(0, 2.2, 0)).addScaledVector(dir, 3);
    const power = 34 * this.def.punch * this.up.punch;
    let hit = false;
    for (const e of [...this.enemies]) {
      const center = e.pos.clone().add(new THREE.Vector3(0, e.kind === "drone" ? 0 : e.kind === "boss" ? 25 : 5, 0));
      const reach = e.kind === "boss" ? 22 : e.kind === "walker" ? 6.5 : 4.5;
      if (center.distanceTo(fist) < reach) {
        this.damage(e, power);
        if (e.kind !== "boss") e.vel.addScaledVector(dir, 60);
        hit = true;
      }
    }
    for (const c of this.cars) {
      if (c.stopped > 0 || c.pos.distanceTo(fist) > 6) continue;
      this.hitCar(c, 100);
      hit = true;
    }
    if (hit) {
      this.punchT = Math.min(this.punchT, 0.05);
      this.dashT = 0;
      this.vel.multiplyScalar(0.2);
      this.shake = 0.7;
      for (let i = 0; i < 10; i++) this.bit(fist.clone(), pick([BOOM_MATS[0], SPARK_MAT]), rand(0.3, 0.7), new THREE.Vector3(rand(-15, 15), rand(-5, 15), rand(-15, 15)), 0.35, -1);
      this.pow(fist);
      this.sound("punch");
    }
    return hit;
  }
  private pows: { el: HTMLDivElement; at: THREE.Vector3; t: number }[] = [];
  private pow(at: THREE.Vector3) {
    const el = this.div({ position: "fixed", fontSize: "40px", fontWeight: "900", color: "#ffd23a", textShadow: "0 0 3px #000, 3px 3px 0 #d8283a", pointerEvents: "none", transform: "translate(-50%,-50%) rotate(-12deg)" }, document.body, pick(["POW!", "BAM!", "WHAM!", "BOOM!", "KAPOW!"]));
    this.pows.push({ el, at: at.clone(), t: 0.6 });
  }
  private slam() {
    if (this.slamT > 0) { this.toast(`💥 Slam is recharging...`, 0.8); return; }
    this.slamT = 6 / this.up.slam;
    const floor = this.floorAt(this.pos.x, this.pos.z);
    this.pos.y = floor + 0.1;
    this.vel.set(0, 0, 0);
    const r = 26 * this.up.slam;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.4, 32).rotateX(-Math.PI / 2), glow(0xffffff, 0.8));
    ring.position.set(this.pos.x, floor + 0.3, this.pos.z);
    this.scene.add(ring);
    this.bits.push({ m: ring, vel: new THREE.Vector3(), life: 0.5, grow: 7, fall: false });
    for (let i = 0; i < 24; i++) this.bit(this.pos.clone(), SMOKE_MAT, rand(1, 2), new THREE.Vector3(rand(-1, 1), 0.1, rand(-1, 1)).normalize().multiplyScalar(rand(20, 40)), 0.7, 1.5);
    for (const e of [...this.enemies]) {
      const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z), dy = Math.abs(e.pos.y - this.pos.y);
      if (d < r + (e.kind === "boss" ? 15 : 0) && dy < 30) {
        this.damage(e, 60 * this.up.slam * this.def.punch);
        if (e.kind === "drone") e.vel.y += 40;
      }
    }
    for (const c of this.cars) if (c.pos.distanceTo(this.pos) < r && c.stopped <= 0) this.hitCar(c, 100);
    this.shake = 1.5;
    this.sound("boom");
  }
  private grab() {
    if (this.carrying) {
      if (Math.hypot(this.pos.x - HOSPITAL.x, this.pos.z - HOSPITAL.z) < 20 && this.pos.y < 15) this.dropAtHospital();
      else this.toast("🏥 Fly to the hospital pad to drop them off!", 1.5);
      return;
    }
    for (const f of this.fires) {
      if (f.pos.distanceTo(this.pos.clone().add(new THREE.Vector3(0, 2, 0))) < 9) {
        this.carrying = f;
        f.person.removeFromParent();
        this.hero.g.add(f.person);
        f.person.position.set(0, 2, 0.9);
        f.person.scale.setScalar(2);
        // The fire goes out when you grab them.
        this.scene.remove(f.g);
        for (let i = 0; i < 12; i++) this.bit(f.pos.clone(), SMOKE_MAT, rand(1, 2), new THREE.Vector3(rand(-3, 3), rand(3, 8), rand(-3, 3)), 1.2, 1.5);
        this.fires.splice(this.fires.indexOf(f), 1);
        this.hospitalTag.visible = true;
        this.toast("🙋 Got them! Fly to the 🏥 hospital pad in the middle of town and press E!", 3);
        this.sound("power");
        return;
      }
    }
    this.toast("🙋 Fly close to a person in a 🔥 fire and press E", 1.5);
  }
  private dropAtHospital() {
    const f = this.carrying!;
    this.hero.g.remove(f.person);
    this.carrying = null;
    this.hospitalTag.visible = false;
    this.done.rescues++;
    this.score += Math.round(250 * this.k);
    this.toast("💚 Rescued! They say THANK YOU, HERO!", 2.5);
    this.sound("yay");
    this.checkWin();
  }

  private damage(e: Enemy, dmg: number) {
    e.hp -= dmg;
    e.flash = 0.12;
    if (e.hp > 0) return;
    this.scene.remove(e.g);
    this.enemies.splice(this.enemies.indexOf(e), 1);
    const at = e.pos.clone().add(new THREE.Vector3(0, e.kind === "boss" ? 25 : e.kind === "walker" ? 5 : 0, 0));
    this.boom(at, e.kind === "boss" ? 6 : e.kind === "walker" ? 2 : 1.2);
    if (e.kind === "boss") {
      this.done.boss = true;
      this.score += Math.round(3000 * this.k);
      this.toast("🏆 YOU BEAT THE MEGA BOT!", 3);
    } else {
      this.done.robots++;
      this.score += Math.round((e.kind === "walker" ? 150 : 80) * this.k);
    }
    this.checkWin();
  }
  private hitCar(c: Car, dmg: number) {
    c.hp -= dmg;
    if (c.hp > 0) return;
    c.stopped = 6;
    c.flip = 1;
    c.speed = 0;
    if (c.robber) {
      this.done.robbers++;
      this.score += Math.round(200 * this.k);
      if (c.tag) { c.g.remove(c.tag); c.tag = null; }
      const cuff = emojiSprite("🚔", 4);
      cuff.position.y = 5;
      c.g.add(cuff);
      this.toast("🚔 Robbers caught! The money is safe!", 2);
      this.sound("yay");
      this.checkWin();
    } else this.toast("😬 Oops, that was a regular car!", 1.2);
  }
  private checkWin() {
    const n = this.need, d = this.done;
    if (d.robots >= n.robots && d.robbers >= n.robbers && d.rescues >= n.rescues && (!n.boss || d.boss) && this.winT <= 0) {
      this.winT = 2.5;
      this.toast(`🎉 Day ${this.day} complete! You saved the city!`, 2.5);
      this.sound("yay");
    }
  }
  private hurt(dmg: number) {
    if (this.koT > 0 || this.winT > 0) return;
    this.hp -= dmg;
    this.hurtFlash = 0.4;
    this.shake = Math.min(1.5, this.shake + dmg / 20);
    this.sound("hit");
    if (this.hp <= 0) {
      this.hp = 0;
      this.koT = 2.5;
      this.toast("😵 KNOCKED OUT!", 2.5);
      if (this.carrying) {
        // Don't worry, they get dropped safely.
        this.hero.g.remove(this.carrying.person);
        this.carrying = null;
        this.hospitalTag.visible = false;
      }
    }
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
  private laserHum: { o: OscillatorNode; g: GainNode } | null = null;
  private sound(kind: string) {
    switch (kind) {
      case "punch": this.noise(0.25, 0.4, 900); this.beep(160, 60, 0.2, "square", 0.12); break;
      case "whoosh": this.noise(0.25, 0.12, 1500); break;
      case "boom": this.noise(0.9, 0.4, 600); this.beep(90, 30, 0.7, "sine", 0.25); break;
      case "hit": this.noise(0.18, 0.25, 1300); break;
      case "zap": this.beep(900, 300, 0.15, "sawtooth", 0.04); break;
      case "power": [523, 659, 784, 1046].forEach((f, i) => this.beep(f, f, 0.15, "triangle", 0.12, i * 0.08)); break;
      case "yay": [659, 784, 1046, 1318].forEach((f, i) => this.beep(f, f, 0.18, "triangle", 0.12, i * 0.09)); break;
      case "alarm": for (let i = 0; i < 4; i++) this.beep(600, 900, 0.25, "sawtooth", 0.08, i * 0.3); break;
    }
  }
  private setLaserSound(on: boolean) {
    const a = this.audio;
    if (!a) return;
    if (!this.laserHum) {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = "sawtooth";
      o.frequency.value = 220;
      g.gain.value = 0;
      o.connect(g).connect(a.destination);
      o.start();
      this.laserHum = { o, g };
    }
    this.laserHum.g.gain.value = on ? 0.03 : 0;
    this.laserHum.o.frequency.value = 220 + Math.random() * 40;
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
    for (let i = 0; i < 18 * Math.min(size, 3); i++) {
      const mat = pick(BOOM_MATS);
      this.bit(at.clone(), mat, rand(0.8, 2) * size, new THREE.Vector3(rand(-1, 1), rand(-0.5, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(6, 22) * Math.sqrt(size)), rand(0.5, 1.2), mat === BOOM_MATS[3] ? 2.5 : -0.6);
    }
    for (let i = 0; i < 8; i++) this.bit(at.clone(), SPARK_MAT, 0.4, new THREE.Vector3(rand(-20, 20), rand(5, 25), rand(-20, 20)), 1, -0.5, true);
    if (at.distanceTo(this.pos) < 400) this.sound("boom");
  }

  // --- Every frame ---
  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.mode === "play" && !this.paused) this.update(dt);
    else if (this.mode === "title") {
      const t = now / 1000;
      this.pos.set(HOSPITAL.x + Math.cos(t * 0.3) * 40, 40 + Math.sin(t) * 2, HOSPITAL.z + Math.sin(t * 0.3) * 40);
      this.hero.g.position.copy(this.pos);
      this.hero.g.rotation.y = -t * 0.3;
      this.hero.body.rotation.x = 1.2;
      this.hero.armR.rotation.x = -3;
      this.hero.cape.rotation.x = 1.2 + Math.sin(t * 8) * 0.15;
      this.camera.position.set(HOSPITAL.x, 55, HOSPITAL.z + 70);
      this.camera.lookAt(this.pos);
    }
    if (this.mode !== "play") this.setLaserSound(false);
    this.updateUi(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    this.flyHero(dt);
    this.updateSpawns(dt);
    this.updateEnemies(dt);
    this.updateCars(dt);
    this.updateBolts(dt);
    this.updateFires(dt);
    this.updateBits(dt);
    if (this.winT > 0) {
      this.winT -= dt;
      if (this.winT <= 0) this.showPick();
    }
    if (this.koT > 0) {
      this.koT -= dt;
      if (this.koT <= 0) this.showKO();
    }
    this.updateCamera(dt);
  }

  private flyHero(dt: number) {
    const k = this.keys, d = this.def;
    const ko = this.koT > 0;
    const fast = k.has("ShiftLeft") || k.has("ShiftRight");
    const speed = (fast ? 75 : 40) * d.fly * this.up.fly;
    const fwd = this.look(), flat = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3(-flat.z, 0, flat.x);
    const want = new THREE.Vector3();
    if (!ko) {
      if (k.has("KeyW")) want.add(fwd);
      if (k.has("KeyS")) want.sub(fwd);
      if (k.has("KeyA")) want.sub(right);
      if (k.has("KeyD")) want.add(right);
      if (k.has("Space")) want.y += 1;
      if (k.has("ControlLeft") || k.has("KeyC")) want.y -= 1;
    }
    if (want.lengthSq() > 0) want.normalize().multiplyScalar(speed);
    if (ko) want.set(0, -20, 0);
    const accel = this.dashT > 0 ? 0 : 4;
    this.vel.lerp(want, Math.min(1, dt * accel));
    this.dashT -= dt;
    this.pos.addScaledVector(this.vel, dt);
    // Bump into buildings: slide along walls, and stand on roofs.
    const b = this.insideBuilding(this.pos, 1);
    if (b) {
      const pushes = [
        { d: this.pos.x - (b.x0 - 1), ax: "x", to: b.x0 - 1 }, { d: b.x1 + 1 - this.pos.x, ax: "x", to: b.x1 + 1 },
        { d: this.pos.z - (b.z0 - 1), ax: "z", to: b.z0 - 1 }, { d: b.z1 + 1 - this.pos.z, ax: "z", to: b.z1 + 1 },
        { d: b.h - this.pos.y, ax: "y", to: b.h + 0.8 },
      ].sort((p, q) => p.d - q.d)[0];
      if (pushes.ax === "x") { this.pos.x = pushes.to; this.vel.x = 0; }
      else if (pushes.ax === "z") { this.pos.z = pushes.to; this.vel.z = 0; }
      else { this.pos.y = pushes.to; this.vel.y = Math.max(0, this.vel.y); }
    }
    const floor = this.floorAt(this.pos.x, this.pos.z);
    if (this.pos.y < floor) { this.pos.y = floor; this.vel.y = Math.max(0, this.vel.y); }
    this.pos.y = Math.min(this.pos.y, 260);
    const lim = HALF + 120;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -lim, lim);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -lim, lim);
    // Punching.
    this.punchT -= dt;
    this.slamT -= dt;
    if (this.punchSwing > 0) {
      this.punchSwing -= dt;
      if (this.punchHit()) this.punchSwing = 0;
    }
    if (this.mouseL && this.punchT <= 0) this.punch();
    // Laser eyes.
    const lasering = !ko && (this.mouseR || k.has("KeyF")) && !this.overheat;
    this.heat = THREE.MathUtils.clamp(this.heat + (lasering ? 0.32 * d.heat : -0.25) * dt, 0, 1);
    if (this.heat >= 1) { this.overheat = true; this.toast("🔥 Laser eyes overheated! Wait a moment...", 1.4); }
    if (this.overheat && this.heat <= 0.3) this.overheat = false;
    this.beam.visible = lasering;
    this.setLaserSound(lasering);
    if (lasering) this.fireLaser(dt);
    if (this.up.regen || d.regen) this.hp = Math.min(this.maxHp, this.hp + (this.up.regen + d.regen) * dt);
    // Pose: lean forward when flying fast, stand up when standing on something.
    const h = this.hero;
    h.g.position.copy(this.pos);
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const onFloor = this.pos.y - floor < 0.3;
    h.g.rotation.y = hs > 2 ? Math.atan2(this.vel.x, this.vel.z) : this.yaw;
    const lean = onFloor ? 0 : Math.min(1.35, hs / 45 + (this.vel.y < -10 ? -0.3 : 0));
    h.body.rotation.x += (lean - h.body.rotation.x) * Math.min(1, dt * 6);
    const t = performance.now() / 1000;
    h.cape.rotation.x = 0.15 + lean * 0.9 + Math.sin(t * 10) * (0.05 + hs / 400);
    const punching = this.punchT > 0.1;
    h.armR.rotation.x = punching ? -Math.PI / 2 - lean : lean > 0.8 ? -Math.PI + 0.2 : Math.sin(t * 2) * 0.1;
    h.armL.rotation.x = lean > 0.8 ? 0.3 : Math.sin(t * 2 + 1) * 0.1;
    for (const [i, l] of h.legs.entries()) l.rotation.x = onFloor && hs > 1 ? Math.sin(t * 10 + i * Math.PI) * 0.5 : lean * 0.15;
    h.body.position.y = onFloor ? 0 : Math.sin(t * 3) * 0.15;
    if (ko) h.body.rotation.z = Math.min(1.5, h.body.rotation.z + dt * 2);
    else h.body.rotation.z = 0;
    // Speed lines when flying fast.
    if (fast && hs > 40 && Math.random() < 0.5) this.bit(this.pos.clone().add(new THREE.Vector3(rand(-1, 1), rand(1, 3), rand(-1, 1))), glow(0xffffff, 0.4), 0.25, new THREE.Vector3(), 0.4, 0);
  }
  private fireLaser(dt: number) {
    const dir = this.camDir();
    const from = new THREE.Vector3();
    this.hero.eyes.getWorldPosition(from);
    // Aim where the camera looks, so the beam goes to the middle of the screen.
    const camHit = this.camera.position.clone().addScaledVector(dir, 200);
    const aim = camHit.sub(from).normalize();
    let len = 160;
    // Stop at buildings.
    for (let s = 2; s < len; s += 2) {
      const p = from.clone().addScaledVector(aim, s);
      if (p.y < 0 || this.insideBuilding(p)) { len = s; break; }
    }
    let hit: Enemy | null = null, hitD = len;
    for (const e of this.enemies) {
      const center = e.pos.clone().add(new THREE.Vector3(0, e.kind === "drone" ? 0 : e.kind === "boss" ? 25 : 5, 0));
      const r = e.kind === "boss" ? 16 : e.kind === "walker" ? 5 : 3;
      const to = center.clone().sub(from);
      const along = to.dot(aim);
      if (along < 0 || along > hitD) continue;
      if (to.addScaledVector(aim, -along).length() < r) { hit = e; hitD = along; }
    }
    let carHit: Car | null = null;
    for (const c of this.cars) {
      if (c.stopped > 0) continue;
      const to = c.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(from);
      const along = to.dot(aim);
      if (along < 0 || along > hitD) continue;
      if (to.addScaledVector(aim, -along).length() < 3) { carHit = c; hitD = along; hit = null; }
    }
    this.beam.position.copy(from);
    this.beam.lookAt(from.clone().add(aim));
    this.beam.scale.set(1 + Math.random() * 0.5, 1 + Math.random() * 0.5, hitD);
    const end = from.clone().addScaledVector(aim, hitD);
    if (Math.random() < 0.6) this.bit(end, pick([BOOM_MATS[0], BOOM_MATS[2]]), rand(0.4, 0.8), new THREE.Vector3(rand(-6, 6), rand(0, 8), rand(-6, 6)), 0.3, -1);
    const dps = 45 * this.def.laser * this.up.laser;
    if (hit) this.damage(hit, dps * dt);
    if (carHit) this.hitCar(carHit, dps * dt);
  }
  private camDir(): THREE.Vector3 {
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    return d;
  }

  private updateSpawns(dt: number) {
    if (this.winT > 0) return;
    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    this.spawnT = Math.max(1.2, 3.5 - this.day * 0.15) / Math.min(1.5, this.k);
    const n = this.need, s = this.spawned;
    const alive = this.enemies.filter((e) => e.kind !== "boss").length;
    const maxAlive = Math.min(12, 3 + this.day + Math.round(this.k * 2));
    if (s.robots < n.robots && alive < maxAlive) {
      this.spawnRobot(this.day >= 2 && Math.random() < 0.35 ? "walker" : "drone");
      s.robots++;
    }
    const robbersAlive = this.cars.filter((c) => c.robber && c.stopped <= 0).length;
    if (s.robbers < n.robbers && robbersAlive < 2 && Math.random() < 0.35) {
      this.addCar(true);
      s.robbers++;
      this.toast("🚨 Robbers! Find the 💰 car and stop it!", 2);
      this.sound("alarm");
    }
    if (s.rescues < n.rescues && this.fires.length < 1 && !this.carrying && Math.random() < 0.3) {
      this.startFire();
      s.rescues++;
      this.toast("🔥 A building is on fire! Someone needs help!", 2.2);
    }
    if (n.boss && !s.boss && s.robots >= Math.floor(n.robots / 2)) {
      this.spawnRobot("boss");
      s.boss = true;
      this.toast("⚠️ THE MEGA BOT IS HERE! ⚠️", 3);
      this.sound("alarm");
    }
  }

  private updateEnemies(dt: number) {
    const k = this.k;
    const heroAt = this.pos.clone().add(new THREE.Vector3(0, 2, 0));
    for (const e of [...this.enemies]) {
      e.flash -= dt;
      e.bob += dt;
      const to = heroAt.clone().sub(e.pos);
      const dist = to.length();
      if (e.kind === "drone") {
        // Circle around you and shoot.
        const want = to.clone().normalize().multiplyScalar(dist > 55 ? 26 : dist < 30 ? -20 : 0);
        want.add(new THREE.Vector3(-to.z, 0, to.x).normalize().multiplyScalar(14 * Math.sin(e.bob * 0.7)));
        want.y += (heroAt.y + 8 - e.pos.y) * 0.8;
        e.vel.lerp(want.multiplyScalar(0.8 + 0.3 * k), Math.min(1, dt * 1.5));
      } else {
        // Walk along the ground toward you.
        const flat = new THREE.Vector3(to.x, 0, to.z);
        const stop = e.kind === "boss" ? 50 : 25;
        const sp = (e.kind === "boss" ? 7 : 9) * (0.7 + 0.3 * k);
        const want = flat.length() > stop ? flat.normalize().multiplyScalar(sp) : new THREE.Vector3();
        e.vel.x += (want.x - e.vel.x) * Math.min(1, dt * 2);
        e.vel.z += (want.z - e.vel.z) * Math.min(1, dt * 2);
        e.vel.y = 0;
      }
      e.pos.addScaledVector(e.vel, dt);
      if (e.kind !== "boss") {
        const b = this.insideBuilding(e.pos.clone().setY(Math.max(e.pos.y, 1)), 2);
        if (b && e.kind === "drone") e.pos.y = b.h + 4;
        if (b && e.kind === "walker") e.pos.addScaledVector(e.vel, -dt);
      }
      if (e.kind === "drone") e.pos.y = Math.max(e.pos.y, this.floorAt(e.pos.x, e.pos.z) + 4);
      else e.pos.y = 0;
      e.pos.x = THREE.MathUtils.clamp(e.pos.x, -HALF - 100, HALF + 100);
      e.pos.z = THREE.MathUtils.clamp(e.pos.z, -HALF - 100, HALF + 100);
      e.g.position.copy(e.pos);
      e.g.rotation.y = Math.atan2(to.x, to.z);
      if (e.kind !== "drone") e.g.position.y = Math.abs(Math.sin(e.bob * 4)) * (e.kind === "boss" ? 1.5 : 0.4);
      else e.g.position.y += Math.sin(e.bob * 3) * 0.6;
      e.g.visible = e.flash > 0 ? Math.floor(e.flash * 40) % 2 === 0 : true;
      // Shooting.
      e.fireT -= dt;
      const range = e.kind === "boss" ? 260 : 160;
      if (e.fireT <= 0 && dist < range && this.koT <= 0) {
        const eye = e.pos.clone().add(new THREE.Vector3(0, e.kind === "drone" ? 0 : e.kind === "boss" ? 34 : 7.7, 0));
        const spread = 0.06 / k;
        const lead = heroAt.clone().addScaledVector(this.vel, dist / 90);
        const aim = lead.sub(eye).normalize().add(new THREE.Vector3(rand(-spread, spread), rand(-spread, spread), rand(-spread, spread))).normalize();
        if (e.kind === "boss") {
          e.fireT = 0.5 / Math.min(1.6, k);
          for (const off of [-0.08, 0, 0.08]) this.shootBolt(eye, aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), off), 12 * k, true);
        } else {
          e.fireT = (e.kind === "walker" ? 1.6 : 2) / Math.min(1.6, k) * rand(0.8, 1.3);
          this.shootBolt(eye, aim, (e.kind === "walker" ? 9 : 6) * k, false);
        }
      }
    }
  }
  private shootBolt(from: THREE.Vector3, dir: THREE.Vector3, dmg: number, big: boolean) {
    const m = new THREE.Mesh(BOLT_GEO, glow(big ? 0xff4aff : 0xff3a2a));
    m.scale.setScalar(big ? 2.2 : 1);
    m.position.copy(from);
    this.scene.add(m);
    this.bolts.push({ m, pos: from.clone(), vel: dir.multiplyScalar(big ? 75 : 90), dmg, life: 4, big });
    if (from.distanceTo(this.pos) < 200) this.sound("zap");
  }
  private updateBolts(dt: number) {
    const heroAt = this.pos.clone().add(new THREE.Vector3(0, 2, 0));
    for (const b of [...this.bolts]) {
      b.pos.addScaledVector(b.vel, dt);
      b.m.position.copy(b.pos);
      b.life -= dt;
      let gone = b.life <= 0 || b.pos.y < 0 || !!this.insideBuilding(b.pos);
      if (!gone && b.pos.distanceTo(heroAt) < (b.big ? 4 : 2.6)) {
        this.hurt(b.dmg);
        gone = true;
      }
      if (gone) {
        this.scene.remove(b.m);
        this.bolts.splice(this.bolts.indexOf(b), 1);
        for (let i = 0; i < 4; i++) this.bit(b.pos.clone(), BOOM_MATS[2], 0.4, new THREE.Vector3(rand(-5, 5), rand(0, 6), rand(-5, 5)), 0.3, -1);
      }
    }
  }
  private updateCars(dt: number) {
    for (const c of [...this.cars]) {
      if (c.stopped > 0) {
        c.stopped -= dt;
        c.flip = Math.min(Math.PI, c.flip + dt * 6);
        c.g.rotation.z = c.flip;
        c.g.position.y = Math.sin(Math.min(1, c.flip / Math.PI) * Math.PI) * 3 + (c.flip >= Math.PI ? 2.3 : 0);
        if (c.stopped <= 0) {
          this.scene.remove(c.g);
          this.cars.splice(this.cars.indexOf(c), 1);
          if (!c.robber) this.addCar(false);
        }
        continue;
      }
      // Robbers drive away from you.
      if (c.robber && Math.random() < dt * 0.5) {
        const away = c.pos.clone().sub(this.pos);
        const opts = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
        const best = opts.sort((a, b) => b.dot(away) - a.dot(away))[0];
        if (this.atCrossing(c.pos)) c.dir.copy(best);
      }
      c.pos.addScaledVector(c.dir, c.speed * dt);
      // At the edge of town, turn around.
      if (Math.abs(c.pos.x) > HALF || Math.abs(c.pos.z) > HALF) { c.dir.negate(); c.pos.addScaledVector(c.dir, 2); }
      // Sometimes turn at a crossing.
      if (!c.robber && this.atCrossing(c.pos) && Math.random() < dt * 2) {
        const turn = Math.random() < 0.5 ? 1 : -1;
        c.dir.set(-c.dir.z * turn, 0, c.dir.x * turn);
      }
      // Stay in the right lane of the road you're on.
      const lane = (v: number) => Math.round((v + HALF) / CELL) * CELL - HALF;
      if (Math.abs(c.dir.z) > 0.5) c.pos.x += (lane(c.pos.x) + c.dir.z * 4 - c.pos.x) * Math.min(1, dt * 3);
      else c.pos.z += (lane(c.pos.z) - c.dir.x * 4 - c.pos.z) * Math.min(1, dt * 3);
      c.g.position.copy(c.pos);
      c.g.lookAt(c.pos.clone().add(c.dir));
      if (c.robber && Math.random() < 0.3) this.bit(c.pos.clone().addScaledVector(c.dir, -3).add(new THREE.Vector3(0, 0.6, 0)), SMOKE_MAT, 0.5, new THREE.Vector3(0, 1, 0), 0.6, 1.5);
    }
  }
  private atCrossing(p: THREE.Vector3): boolean {
    const near = (v: number) => Math.abs(((v + HALF) % CELL + CELL) % CELL) < 6 || Math.abs(((v + HALF) % CELL + CELL) % CELL - CELL) < 6;
    return near(p.x) && near(p.z);
  }
  private updateFires(dt: number) {
    const t = performance.now() / 1000;
    for (const f of this.fires) {
      f.flames.forEach((m, i) => { m.scale.set(1, 0.8 + Math.sin(t * 10 + i * 2) * 0.3, 1); });
      f.person.position.y = 1 + Math.abs(Math.sin(t * 5)) * 0.4;
      if (Math.random() < dt * 8) this.bit(f.pos.clone().add(new THREE.Vector3(rand(-2, 2), 3, rand(-2, 2))), SMOKE_MAT, rand(1, 2), new THREE.Vector3(rand(-1, 1), rand(4, 7), rand(-1, 1)), 2, 1);
    }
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
  private updateCamera(dt: number) {
    const cam = this.camera;
    const dir = this.look();
    const back = 12;
    const want = this.pos.clone().add(new THREE.Vector3(0, 3.2, 0)).addScaledVector(dir, -back);
    want.y = Math.max(want.y, this.floorAt(want.x, want.z) + 1.5);
    // Don't let the camera go inside a building.
    if (this.insideBuilding(want)) want.copy(this.pos).add(new THREE.Vector3(0, 3.2, 0)).addScaledVector(dir, -3);
    cam.position.lerp(want, 1 - Math.exp(-dt * 12));
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 3);
      cam.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.shake * 0.5));
    }
    cam.lookAt(this.pos.clone().add(new THREE.Vector3(0, 3.2, 0)).addScaledVector(dir, 20));
  }

  private updateUi(dt: number) {
    const playing = this.mode === "play";
    for (const el of [this.ui.hud, this.ui.tasks, this.ui.bars, this.ui.cross]) el.style.display = playing ? "block" : "none";
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.ui.toast.style.display = "none"; }
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.ui.flash.style.opacity = String(Math.min(1, this.hurtFlash * 2.5 + (playing && this.hp < this.maxHp * 0.25 ? 0.35 : 0)));
    const w = window.innerWidth, h = window.innerHeight;
    for (const p of [...this.pows]) {
      p.t -= dt;
      const v = p.at.clone().project(this.camera);
      p.el.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
      p.el.style.top = `${(-v.y * 0.5 + 0.5) * h - (0.6 - p.t) * 60}px`;
      p.el.style.opacity = String(Math.min(1, p.t * 3));
      if (p.t <= 0 || !playing) { p.el.remove(); this.pows.splice(this.pows.indexOf(p), 1); }
    }
    const boss = this.enemies.find((e) => e.kind === "boss");
    this.ui.bossBar.style.display = playing && boss ? "block" : "none";
    if (!playing) return;
    const n = this.need, d = this.done;
    const line = (emoji: string, label: string, a: number, b: number) => `<div style="color:${a >= b ? "#7aff7a" : "#fff"}">${a >= b ? "✅" : emoji} ${label}: ${Math.min(a, b)}/${b}</div>`;
    this.ui.tasks.innerHTML = `<div style="font-size:16px;opacity:0.85">Save the city:</div>` +
      line("🤖", "Robots", d.robots, n.robots) + line("🚗", "Robbers", d.robbers, n.robbers) + line("🔥", "Rescues", d.rescues, n.rescues) +
      (n.boss ? `<div style="color:${d.boss ? "#7aff7a" : "#ff8aff"}">${d.boss ? "✅" : "👾"} Mega Bot</div>` : "") +
      (this.carrying ? `<div style="color:#ffd23a">🙋 Carrying someone! Go to 🏥</div>` : "");
    this.ui.hud.innerHTML = `🦸 ${this.def.name} · Day ${this.day} · ${DIFFS[this.diff].emoji} ${DIFFS[this.diff].name}<br>⭐ ${this.score}`;
    const bar = (frac: number, color: string) => `<div style="height:15px;background:rgba(0,0,0,0.5);border:2px solid #fff;border-radius:8px;overflow:hidden;margin:2px 0 7px"><div style="height:100%;width:${Math.max(0, Math.min(1, frac)) * 100}%;background:${color}"></div></div>`;
    this.ui.bars.innerHTML = `❤️ Health ${Math.ceil(this.hp)}/${this.maxHp}${bar(this.hp / this.maxHp, this.hp < this.maxHp * 0.3 ? "#ff3a3a" : "#4ad84a")}` +
      `🔴 Laser heat ${this.overheat ? "(TOO HOT!)" : ""}${bar(this.heat, this.overheat ? "#ff3a3a" : "#ff8a3a")}` +
      `💥 Slam (Q) ${this.slamT <= 0 ? "READY!" : ""}${bar(1 - Math.max(0, this.slamT) / (6 / this.up.slam), this.slamT <= 0 ? "#ffd23a" : "#8a7a3a")}`;
    if (boss) this.ui.bossBar.innerHTML = `👾 MEGA BOT${bar(boss.hp / boss.max, "#ff4aff")}`;
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
