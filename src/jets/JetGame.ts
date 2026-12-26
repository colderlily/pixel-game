// Sky Aces: a fighter jet team battle. Your team of 25 jets against 25 enemy jets over the ocean islands.
// You can fly Jets 1 to 9 (press 1-9 or Tab to jump between them); the 16 wingmen fight on their own.
// Dogfight with guns and lock-on missiles, dodge missiles with flares and barrel rolls.
// If Jets 1 to 9 all get shot down, you bail out!

import * as THREE from "three";
import { addTouchControls, TOUCH, type TouchControls } from "../core/touch";
import { glow, inked, toon } from "../sprout/look";
import { bake } from "../dragon/models";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// --- Jets you can fly -------------------------------------------------------------------------
interface Shape { span: number; sweep: number; twin: boolean; canard: boolean; long: number }
interface JetDef {
  id: string; name: string; emoji: string; desc: string; body: number; accent: number;
  hp: number; speed: number; turn: number; missiles: number; flares: number; guns: number; shape: Shape;
}
const BASIC: Shape = { span: 1, sweep: 0.42, twin: false, canard: false, long: 1 };
const JETS: JetDef[] = [
  { id: "striker", name: "Striker", emoji: "✈️", desc: "Good at everything", body: 0xd8e0ea, accent: 0x2a5ad8, hp: 100, speed: 1, turn: 1, missiles: 6, flares: 3, guns: 1, shape: BASIC },
  { id: "razor", name: "Razor", emoji: "💨", desc: "Super fast and turns sharp, but fragile", body: 0xf0c030, accent: 0x2a2a2a, hp: 75, speed: 1.15, turn: 1.25, missiles: 5, flares: 3, guns: 1, shape: { span: 0.85, sweep: 0.6, twin: false, canard: true, long: 0.95 } },
  { id: "ironclad", name: "Ironclad", emoji: "🔩", desc: "Slow but super tough, with extra missiles", body: 0x5a7a4a, accent: 0xc8a050, hp: 150, speed: 0.9, turn: 0.85, missiles: 9, flares: 3, guns: 1, shape: { span: 1.2, sweep: 0.2, twin: true, canard: false, long: 1.1 } },
  { id: "phantom", name: "Phantom", emoji: "👻", desc: "Sneaky stealth jet with lots of flares", body: 0x2a2a35, accent: 0x8a4ae8, hp: 85, speed: 1.1, turn: 1.1, missiles: 6, flares: 7, guns: 1, shape: { span: 1.1, sweep: 0.75, twin: true, canard: false, long: 1 } },
  { id: "shredder", name: "Shredder", emoji: "🔫", desc: "Super fast guns that shred enemies", body: 0x3a8a4a, accent: 0x1a1a1a, hp: 90, speed: 1.05, turn: 1.15, missiles: 4, flares: 3, guns: 1.6, shape: { span: 0.95, sweep: 0.5, twin: false, canard: true, long: 1.05 } },
  { id: "thunder", name: "Thunderbolt", emoji: "⚡", desc: "Missile master: carries 14 missiles", body: 0xf0f0f0, accent: 0xd8283a, hp: 115, speed: 0.95, turn: 0.95, missiles: 14, flares: 3, guns: 0.85, shape: { span: 1.25, sweep: 0.3, twin: true, canard: true, long: 1.05 } },
  { id: "comet", name: "Comet", emoji: "☄️", desc: "The fastest jet in the sky!", body: 0xff8a2a, accent: 0xffe040, hp: 70, speed: 1.35, turn: 1.05, missiles: 5, flares: 3, guns: 1, shape: { span: 0.75, sweep: 0.8, twin: false, canard: false, long: 1.25 } },
  { id: "titan", name: "Titan", emoji: "🛡️", desc: "A flying tank. Hard to shoot down", body: 0x6a6a72, accent: 0xd8a830, hp: 210, speed: 0.8, turn: 0.75, missiles: 7, flares: 4, guns: 1.15, shape: { span: 1.4, sweep: 0.15, twin: true, canard: false, long: 1.2 } },
  { id: "blizzard", name: "Blizzard", emoji: "❄️", desc: "Turns the sharpest of all jets", body: 0xe8f8ff, accent: 0x3ac8e8, hp: 95, speed: 1.05, turn: 1.45, missiles: 6, flares: 4, guns: 1, shape: { span: 1.05, sweep: 0.45, twin: true, canard: true, long: 0.95 } },
  { id: "inferno", name: "Inferno", emoji: "🔥", desc: "Hot guns and lots of missiles", body: 0xc8281a, accent: 0xffa020, hp: 95, speed: 1.05, turn: 1.05, missiles: 9, flares: 3, guns: 1.3, shape: { span: 1, sweep: 0.55, twin: false, canard: true, long: 1.1 } },
];
const FLYABLE = 9; // Jets 1-9: you can jump into these
const WINGMEN = 41; // the rest of your team flies on its own
const ENEMIES = 50;
const WING_BODY = 0x8aa8c8, WING_ACCENT = 0x2a5ad8;
const ENEMY_SHAPES: Shape[] = [BASIC, { span: 1.1, sweep: 0.3, twin: true, canard: false, long: 1.05 }, { span: 0.9, sweep: 0.65, twin: false, canard: true, long: 1 }];
const WORLD_R = 3600;
const BEST_KEY = "sky-aces-best";
const DIFF_KEY = "sky-aces-difficulty";
const SAVE_KEY = "sky-aces-save";
interface Progress {
  jet: string; diff: number; battle: number; score: number; kills: number; pick?: boolean;
  maxHp: number; fireRate: number; gunDmg: number; maxMissiles: number; reloadTime: number; maxFlares: number; speedMul: number; regen: number;
}
/** How tough the enemy is. k makes them faster, sharper, better at aiming and tougher. */
const DIFFS = [
  { name: "Really Easy", emoji: "🍼", color: "#5ad85a", k: 0.45 },
  { name: "Easy", emoji: "🙂", color: "#3aa8d8", k: 0.75 },
  { name: "Medium", emoji: "😐", color: "#8a8ad8", k: 0.9 },
  { name: "Hard", emoji: "😤", color: "#e8a030", k: 1.05 },
  { name: "Very Hard", emoji: "😈", color: "#d8483a", k: 1.35 },
  { name: "World Ending", emoji: "☠️", color: "#5a1a6a", k: 1.8 },
];

interface Island { x: number; z: number; r: number; h: number; seed: number }
interface Plane {
  g: THREE.Group; flames: THREE.Mesh[]; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; hp: number; max: number;
  team: 0 | 1; slot: number; jet: JetDef | null; boss: boolean; name: string; turn: number; fireT: number; missileT: number; breakT: number; wander: THREE.Vector3;
  radius: number; bank: number; hitFlash: number; target: Plane | null; retargetT: number; dead: boolean;
}
interface Shot { pos: THREE.Vector3; vel: THREE.Vector3; life: number; team: 0 | 1; dmg: number; byMe: boolean }
interface Missile { g: THREE.Group; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; team: 0 | 1; byMe: boolean; target: Plane | null; flare: Flare | null; life: number; smokeT: number; turn: number }
interface Flare { m: THREE.Mesh; pos: THREE.Vector3; vel: THREE.Vector3; life: number }
interface Bit { m: THREE.Mesh; vel: THREE.Vector3; life: number; grow: number }
interface Upgrade { emoji: string; name: string; desc: string; apply: () => void }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

// --- Shared shapes and colors -------------------------------------------------------------------
const SHOT_GEO = new THREE.CapsuleGeometry(0.22, 3.2, 2, 6).rotateX(Math.PI / 2);
const MISSILE_GEO = new THREE.CylinderGeometry(0.22, 0.22, 2.6, 8);
const FLARE_GEO = new THREE.SphereGeometry(0.6, 6, 4);
const BIT_GEO = new THREE.SphereGeometry(1, 6, 4);
const BOOM_MATS = [glow(0xffd23a, 0.95), glow(0xff8a2a, 0.9), glow(0xff3a1a, 0.85), glow(0x4a4a4a, 0.55)];
const SMOKE_MAT = glow(0xdddddd, 0.45);
const FLARE_MAT = glow(0xfff0b0);
const SPARK_MAT = glow(0xffb040, 0.8);
const TRAIL_MAT = glow(0xffffff, 0.35);
const SPLASH_MAT = glow(0xe0f4ff, 0.7);
const FLAME_MAT = glow(0xffa030, 0.85);
const MAX_SHOTS = 3000;
const HAZE = 0xcfe4f6;
const SUN_DIR = new THREE.Vector3(0.45, 0.55, 0.7).normalize();
const MAX_BITS = 900;

// --- Models (every jet's nose points along +Z) -------------------------------------------------
function part(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, parent: THREE.Object3D, ink = true): THREE.Mesh {
  const m = ink ? inked(geo, toon(color), 1.04) : new THREE.Mesh(geo, toon(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const metalCache = new Map<number, THREE.MeshStandardMaterial>();
function metal(color: number, rough = 0.42): THREE.MeshStandardMaterial {
  let m = metalCache.get(color * 10 + Math.round(rough * 10));
  if (!m) metalCache.set(color * 10 + Math.round(rough * 10), (m = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: rough })));
  return m;
}
function mpart(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
/** A swept wing shaped like a real jet wing (thick at the body, pointy at the tip). */
function wingGeo(span: number, root: number, tip: number, sweep: number, thick: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(0, root / 2);
  sh.lineTo(span, root / 2 - sweep * span);
  sh.lineTo(span, root / 2 - sweep * span - tip);
  sh.lineTo(0, -root / 2);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false });
  g.rotateX(Math.PI / 2);
  g.translate(0, thick / 2, 0);
  return g;
}
function jetParts(body: number, accent: number, shape: Shape = BASIC): THREE.Group {
  const inner = new THREE.Group();
  const B = metal(body), A = metal(accent), dark = metal(0x2a2a30, 0.6);
  const L = shape.long;
  mpart(new THREE.CylinderGeometry(0.75, 0.9, 8 * L, 14), B, 0, 0, 0, inner).rotation.x = Math.PI / 2;
  mpart(new THREE.ConeGeometry(0.75, 3.4, 14), B, 0, 0, 4 * L + 1.7, inner).rotation.x = Math.PI / 2;
  mpart(new THREE.ConeGeometry(0.28, 1, 10), A, 0, 0, 4 * L + 3.6, inner).rotation.x = Math.PI / 2;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10), new THREE.MeshStandardMaterial({ color: 0x2a5a8a, metalness: 0.9, roughness: 0.08, emissive: 0x0a2a4a }));
  glass.scale.set(0.9, 0.8, 2.3);
  glass.position.set(0, 0.62, 2.6 * L);
  inner.add(glass);
  // Air intakes on the sides.
  for (const s of [-1, 1]) mpart(new THREE.BoxGeometry(0.5, 0.8, 2.2), dark, s * 0.85, -0.1, 1.2 * L, inner);
  for (const s of [-1, 1]) {
    const w = mpart(wingGeo(4.6 * shape.span, 3.6, 1.0, shape.sweep, 0.16), B, s * 0.6, -0.12, -0.4 * L, inner);
    if (s < 0) w.scale.x = -1;
    const tip = mpart(new THREE.BoxGeometry(0.12, 0.12, 1.2), A, s * (0.6 + 4.6 * shape.span), -0.05, -0.4 * L + 1.2 - shape.sweep * 4.6 * shape.span, inner);
    tip.castShadow = false;
    const stab = mpart(wingGeo(1.9 * shape.span, 1.6, 0.6, 0.5, 0.12), B, s * 0.5, 0, -3.4 * L, inner);
    if (s < 0) stab.scale.x = -1;
    if (shape.canard) {
      const c = mpart(wingGeo(1.1, 0.9, 0.35, 0.5, 0.1), A, s * 0.6, 0.1, 3 * L, inner);
      if (s < 0) c.scale.x = -1;
    }
    // Tail fins: two leaning fins, or one tall fin.
    if (shape.twin) {
      const fin = mpart(wingGeo(2, 1.9, 0.8, 0.5, 0.14), A, s * 0.7, 0.4, -3.1 * L, inner);
      fin.rotation.z = s > 0 ? Math.PI / 2 - 0.35 : -Math.PI / 2 + 0.35;
      if (s < 0) fin.scale.y = -1;
    }
    mpart(new THREE.CylinderGeometry(0.14, 0.14, 2, 8), metal(0xf0f0f0), s * 2.4 * shape.span, -0.42, -0.2, inner).rotation.x = Math.PI / 2;
  }
  if (!shape.twin) {
    const fin = mpart(wingGeo(2.2, 2.2, 0.9, 0.6, 0.16), A, 0, 0.5, -3.1 * L, inner);
    fin.rotation.z = Math.PI / 2;
  }
  // Engine nozzles.
  for (const x of shape.twin ? [-0.42, 0.42] : [0]) {
    mpart(new THREE.CylinderGeometry(shape.twin ? 0.42 : 0.62, shape.twin ? 0.5 : 0.72, 1, 14, 1, true), dark, x, 0, -4 * L - 0.4, inner).rotation.x = Math.PI / 2;
  }
  return inner;
}
function fortressParts(): THREE.Group {
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(3.2);
  outer.add(inner);
  part(new THREE.CylinderGeometry(1.4, 1.2, 12, 14), 0x4a4a55, 0, 0, 0, inner).rotation.x = Math.PI / 2;
  part(new THREE.SphereGeometry(1.4, 14, 10), 0x4a4a55, 0, 0, 6, inner).scale.z = 1.4;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), toon(0xff4a3a, { emissive: 0x6a0a0a }));
  glass.position.set(0, 0.7, 7);
  inner.add(glass);
  part(new THREE.BoxGeometry(18, 0.35, 3.2), 0x3a3a45, 0, 0, 0, inner);
  part(new THREE.BoxGeometry(6, 0.25, 1.8), 0x3a3a45, 0, 0, -5.4, inner);
  part(new THREE.BoxGeometry(0.3, 3, 2.2), 0xd8483a, 0, 1.6, -5.2, inner);
  for (const x of [-6.5, -3.5, 3.5, 6.5]) part(new THREE.CylinderGeometry(0.6, 0.6, 3, 10), 0x2a2a30, x, -0.5, 0.4, inner).rotation.x = Math.PI / 2;
  for (const [x, y] of [[0, 1.4], [0, -1.4], [-4, 0.5], [4, 0.5]]) part(new THREE.SphereGeometry(0.5, 8, 6), 0xd8483a, x, y, 2, inner);
  return outer;
}
/** Jet models are merged into a few meshes and shared, so 50 jets can fly without slowing down. */
const modelCache = new Map<string, THREE.Group>();
function jetModel(body: number, accent: number, boss = false, shape: Shape = BASIC): { g: THREE.Group; flames: THREE.Mesh[] } {
  const key = boss ? "boss" : `${body}|${accent}|${JSON.stringify(shape)}`;
  let base = modelCache.get(key);
  if (!base) {
    base = bake(boss ? fortressParts() : jetParts(body, accent, shape));
    modelCache.set(key, base);
  }
  const g = new THREE.Group();
  g.add(base.clone());
  const flames: THREE.Mesh[] = [];
  const tail = -4 * shape.long - 1.9;
  const spots = boss ? [-6.5, -3.5, 3.5, 6.5].map((x) => [x * 3.2, -1.6, -6.4, 1.6]) : shape.twin ? [[-0.42, 0, tail, 0.72], [0.42, 0, tail, 0.72]] : [[0, 0, tail, 1]];
  for (const [x, y, z, s] of spots) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.55 * s, 2.6 * s, 10), FLAME_MAT);
    f.rotation.x = -Math.PI / 2;
    f.position.set(x, y, z);
    g.add(f);
    flames.push(f);
  }
  return { g, flames };
}
/** A floating number over Jets 1-9 so you can tell which is which. */
function numberTag(n: number): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(42,90,216,0.85)";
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
  const t = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false }));
  s.scale.set(0.035, 0.035, 1);
  s.position.y = 3.5;
  s.renderOrder = 5;
  return s;
}
function buildParachute(): THREE.Group {
  const g = new THREE.Group();
  const chute = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), toon(0xff6a2a, { side: THREE.DoubleSide }));
  chute.position.y = 7;
  g.add(chute);
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(5.05, 16, 8, 0, Math.PI * 2, 0.5, 0.25), toon(0xffffff, { side: THREE.DoubleSide }));
  stripe.position.y = 7;
  g.add(stripe);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6.5, 4), toon(0x2a2a2a));
    line.position.set(Math.cos(a) * 2.2, 4.4, Math.sin(a) * 2.2);
    line.lookAt(0, 1.5, 0);
    line.rotateX(Math.PI / 2);
    g.add(line);
  }
  const pilot = new THREE.Group();
  part(new THREE.CylinderGeometry(0.45, 0.5, 1.3, 10), 0x5a7a4a, 0, 0.6, 0, pilot);
  part(new THREE.SphereGeometry(0.45, 10, 8), 0xf2c8a0, 0, 1.6, 0, pilot);
  part(new THREE.SphereGeometry(0.5, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8e8e8, 0, 1.7, 0, pilot);
  for (const s of [-1, 1]) {
    const arm = part(new THREE.BoxGeometry(0.22, 1.1, 0.22), 0x5a7a4a, s * 0.55, 1.4, 0, pilot);
    arm.rotation.z = s * 2.6;
    part(new THREE.BoxGeometry(0.25, 1, 0.25), 0x3a4a3a, s * 0.2, -0.4, 0, pilot);
  }
  g.add(pilot);
  return g;
}

// --- The game --------------------------------------------------------------------------------
export class JetGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(70, 1, 0.5, 7000);
  private last = performance.now();
  private keys = new Set<string>();
  private mouseFire = false;
  private audio: AudioContext | null = null;

  private mode: "title" | "play" | "pick" | "bail" | "dead" = "title";
  private paused = false;
  private def = JETS[0];
  /** Jet 1 is the jet you picked; Jets 2-9 are all different kinds of jets. */
  private slotJet(slot: number): JetDef {
    return slot <= 1 ? this.def : JETS.filter((j) => j !== this.def)[(slot - 2) % (JETS.length - 1)];
  }
  /** The kind of jet you're flying right now. */
  private get fly(): JetDef { return this.me?.jet ?? this.def; }
  /** Max health for a jet you fly: its own health plus your armor upgrades. */
  private maxFor(p: Plane): number { return (p.jet ?? this.def).hp + (this.maxHp - this.def.hp); }
  private diff = 1;
  private get k() { return DIFFS[this.diff].k; }
  private islands: Island[] = [];

  // Every jet in the sky, and the one you're flying.
  private planes: Plane[] = [];
  private me: Plane | null = null;
  private lastPos = new THREE.Vector3(0, 140, 0);
  private yaw = 0;
  private pitch = 0;
  private bank = 0;
  private speed = 70;
  private maxHp = 100;
  private boost = 1;
  private rollT = 0;
  private rollDir = 1;
  private hurtFlash = 0;
  private shake = 0;
  private respawnT = 0;
  private titleJet: { g: THREE.Group; flames: THREE.Mesh[] } | null = null;
  private chute: THREE.Group | null = null;
  private bailT = 0;

  // Weapons and upgrades.
  private gunT = 0;
  private gunSide = 1;
  private fireRate = 11;
  private gunDmg = 1;
  private missiles = 6;
  private maxMissiles = 6;
  private reloadT = 0;
  private reloadTime = 5;
  private flares = 3;
  private maxFlares = 3;
  private flareT = 0;
  private flareShield = 0;
  private flareRecharge = 0;
  private speedMul = 1;
  private regen = 0;
  private lockOn: Plane | null = null;
  private lockT = 0;
  private lockBeepT = 0;

  private shots: Shot[] = [];
  private shotMesh: THREE.InstancedMesh[] = [];
  private rockets: Missile[] = [];
  private flareList: Flare[] = [];
  private bits: Bit[] = [];

  private battle = 0;
  private score = 0;
  private kills = 0;
  private best = 0;
  private winT = 0;

  private ui = {} as {
    hud: HTMLDivElement; bars: HTMLDivElement; cross: HTMLDivElement; lock: HTMLDivElement; warn: HTMLDivElement; toast: HTMLDivElement;
    menu: HTMLDivElement; flash: HTMLDivElement; radar: HTMLCanvasElement; ammo: HTMLDivElement; arrow: HTMLDivElement; teams: HTMLDivElement;
  };
  private toastT = 0;

  constructor(host: HTMLElement) {
    try {
      // Old saves had no Medium level: move Hard and up one step so they stay the same.
      if (localStorage.getItem("sky-aces-diffv") !== "2") {
        const old = localStorage.getItem(DIFF_KEY);
        if (old !== null && Number(old) >= 2) localStorage.setItem(DIFF_KEY, String(Number(old) + 1));
        const sv = localStorage.getItem(SAVE_KEY);
        if (sv) { const o = JSON.parse(sv); if (o.diff >= 2) { o.diff++; localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } }
        localStorage.setItem("sky-aces-diffv", "2");
      }
      this.best = Number(localStorage.getItem(BEST_KEY)) || 0;
      const d = Number(localStorage.getItem(DIFF_KEY));
      if (d >= 0 && d < DIFFS.length && localStorage.getItem(DIFF_KEY) !== null) this.diff = d;
    } catch { /* no saving */ }
    // Phones and tablets: no smooth edges, so it runs smoothly.
    this.renderer = new THREE.WebGLRenderer({ antialias: !TOUCH });
    this.renderer.setPixelRatio(1);
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.scene.background = new THREE.Color(HAZE);
    this.scene.fog = new THREE.Fog(HAZE, 700, 4200);
    this.scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a6a5a, 1.2));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
    sun.position.copy(SUN_DIR).multiplyScalar(500);
    this.scene.add(sun);
    // Reflections so the jets look shiny and metal.
    try {
      const pm = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.6;
    } catch { /* no reflections, that's ok */ }
    this.buildWorld();
    // All bullets are drawn with two instanced meshes (your team yellow, enemies red).
    for (const color of [0xffe060, 0xff4a3a]) {
      const im = new THREE.InstancedMesh(SHOT_GEO, glow(color), MAX_SHOTS);
      im.count = 0;
      im.frustumCulled = false;
      this.scene.add(im);
      this.shotMesh.push(im);
    }
    this.buildUi();
    this.bindInput();
    this.touch = addTouchControls({
      stick: "arrows",
      buttons: [
        { label: "🔫<br>GUNS", code: "Space", color: "rgba(230,80,80,.55)" },
        { label: "🚀<br>MISSILE", code: "KeyF", color: "rgba(230,160,40,.55)" },
        { label: "BOOST", code: "ShiftLeft", color: "rgba(60,140,230,.5)" },
        { label: "FLARES", code: "KeyX" },
        { label: "ROLL", code: "KeyQ" },
        { label: "NEXT<br>JET", code: "KeyC" },
      ],
      top: [{ label: "⏸ PAUSE", code: "KeyP" }],
    });
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- The world ---
  private sky!: THREE.Mesh;
  private sunGlow!: THREE.Sprite;
  private waves!: THREE.CanvasTexture;
  private buildWorld() {
    const s = this.scene;
    // A sky that fades from deep blue on top to hazy white at the horizon.
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(6500, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x1f5fc8) }, bottom: { value: new THREE.Color(HAZE) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.4 + 0.02, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.6)), 1.0); }",
    }));
    this.sky.renderOrder = -1;
    s.add(this.sky);
    // The sun.
    const sc = document.createElement("canvas");
    sc.width = sc.height = 128;
    const sg = sc.getContext("2d")!;
    const grad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,240,1)");
    grad.addColorStop(0.12, "rgba(255,250,220,1)");
    grad.addColorStop(0.3, "rgba(255,230,160,0.35)");
    grad.addColorStop(1, "rgba(255,220,150,0)");
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 128, 128);
    this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sc), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.sunGlow.scale.setScalar(1400);
    s.add(this.sunGlow);
    // Shiny ocean with little moving waves.
    const wc = document.createElement("canvas");
    wc.width = wc.height = 128;
    const wg = wc.getContext("2d")!;
    wg.fillStyle = "#808080";
    wg.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 260; k++) {
      wg.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.25)";
      wg.beginPath();
      wg.ellipse(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 10, 1 + Math.random() * 3, 0, 0, Math.PI * 2);
      wg.fill();
    }
    this.waves = new THREE.CanvasTexture(wc);
    this.waves.wrapS = this.waves.wrapT = THREE.RepeatWrapping;
    this.waves.repeat.set(500, 500);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000), new THREE.MeshPhongMaterial({ color: 0x15609a, specular: 0xa8d8ff, shininess: 90, bumpMap: this.waves, bumpScale: 1.2 }));
    sea.rotation.x = -Math.PI / 2;
    s.add(sea);
    // Islands with beaches, grassy hills, rocky cliffs and snowy peaks.
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const geos: THREE.BufferGeometry[] = [];
    const trees = new THREE.Group();
    const col = new THREE.Color();
    for (let i = 0; i < 95; i++) {
      const a = r() * Math.PI * 2, d = 200 + r() * 4200;
      const isl: Island = { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 60 + r() * 150, h: 25 + r() * 120, seed: r() * 100 };
      this.islands.push(isl);
      const n = 30;
      const geo = new THREE.PlaneGeometry(isl.r * 2.3, isl.r * 2.3, n, n).rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const colors: number[] = [];
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v) + isl.x, z = pos.getZ(v) + isl.z;
        const h = this.islandH(isl, x, z);
        pos.setXYZ(v, x, h, z);
        const f = h / isl.h;
        if (h < 3.2) col.setHex(0xe8d49a);
        else if (f < 0.5) col.setHex(0x4aa84a).lerp(new THREE.Color(0x2a7a32), r() * 0.6);
        else if (f < 0.75 || isl.h < 90) col.setHex(0x7a7a68).lerp(new THREE.Color(0x5a6a4a), r() * 0.5);
        else col.setHex(0xffffff);
        colors.push(col.r, col.g, col.b);
      }
      geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      const flat = geo.toNonIndexed();
      flat.computeVertexNormals();
      geos.push(flat);
      // White foam around the beach.
      const foam = new THREE.Mesh(new THREE.RingGeometry(isl.r * 0.98, isl.r * 1.12, 40).rotateX(-Math.PI / 2), glow(0xffffff, 0.55));
      foam.position.set(isl.x, 0.4, isl.z);
      s.add(foam);
      for (let k = 0; k < 14; k++) {
        const ta = r() * Math.PI * 2, td = isl.r * (0.25 + r() * 0.6);
        const tx = isl.x + Math.cos(ta) * td, tz = isl.z + Math.sin(ta) * td;
        const th = this.islandH(isl, tx, tz);
        if (th < 4 || th > isl.h * 0.55) continue;
        const sz = 0.8 + r() * 0.7;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6 * sz, 0.8 * sz, 4 * sz, 5), toon(0x6a4a2a));
        trunk.position.set(tx, th + 2 * sz, tz);
        trees.add(trunk);
        const top = new THREE.Mesh(new THREE.ConeGeometry(4 * sz, 11 * sz, 7), toon(pick([0x2a8a3a, 0x3a9a3a, 0x1f7a30])));
        top.position.set(tx, th + 9 * sz, tz);
        trees.add(top);
      }
    }
    s.add(new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })));
    s.add(bake(trees));
    // Fluffy clouds.
    const clouds = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8a9aaa, roughness: 1, transparent: true, opacity: 0.92, flatShading: true });
    const puff = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 200; i++) {
      const a = r() * Math.PI * 2, d = r() * 4800;
      const cx = Math.cos(a) * d, cy = 170 + r() * 280, cz = Math.sin(a) * d;
      const parts = 5 + Math.floor(r() * 4);
      for (let k = 0; k < parts; k++) {
        const m = new THREE.Mesh(puff, cloudMat);
        m.scale.set(16 + r() * 20, 10 + r() * 12, 14 + r() * 16);
        m.position.set(cx + (k - parts / 2) * 15 + r() * 10, cy + r() * 10, cz + r() * 18);
        clouds.add(m);
      }
    }
    s.add(bake(clouds));
  }
  /** The height of one island's land at this spot (below 0 means under water). */
  private islandH(isl: Island, x: number, z: number): number {
    const t = Math.hypot(x - isl.x, z - isl.z) / isl.r;
    if (t >= 1.15) return -6;
    if (t >= 1) return 1.5 - 7.5 * ((t - 1) / 0.15);
    const bumpy = 0.82 + 0.18 * Math.sin(x * 0.045 + isl.seed) * Math.cos(z * 0.05 - isl.seed) + 0.08 * Math.sin(x * 0.13 + z * 0.11);
    return 1.5 + isl.h * Math.pow(1 - t, 1.3) * bumpy;
  }
  /** How high the land is here (0 over the ocean). */
  private ground(x: number, z: number): number {
    let h = 0;
    for (const i of this.islands) {
      if (Math.abs(x - i.x) > i.r * 1.15 || Math.abs(z - i.z) > i.r * 1.15) continue;
      h = Math.max(h, this.islandH(i, x, z));
    }
    return h;
  }
  private fwd(): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
  }
  private team(t: 0 | 1): Plane[] {
    return this.planes.filter((p) => p.team === t);
  }
  /** Jets 1-9 that are still flying. */
  private flyable(): Plane[] {
    return this.planes.filter((p) => p.team === 0 && p.slot > 0).sort((a, b) => a.slot - b.slot);
  }

  // --- Jets ---
  private addPlane(team: 0 | 1, pos: THREE.Vector3, dir: THREE.Vector3, name: string, slot = 0, boss = false): Plane {
    const model = boss ? jetModel(0, 0, true)
      : team === 0 ? (slot > 0 ? jetModel(this.slotJet(slot).body, this.slotJet(slot).accent, false, this.slotJet(slot).shape) : jetModel(WING_BODY, WING_ACCENT))
      : jetModel(pick([0xb8323a, 0x7a2228, 0x3a3a40]), pick([0xff6a2a, 0xffd23a, 0xd8d8d8]), false, pick(ENEMY_SHAPES));
    model.g.position.copy(pos);
    if (slot > 0) model.g.add(numberTag(slot));
    this.scene.add(model.g);
    const b = this.battle;
    const k = this.k;
    const max = boss ? (60 + b * 10) * (0.5 + 0.5 * k) : team === 1 ? Math.max(3, Math.round((9 + b) * (0.55 + 0.45 * k))) : slot > 0 ? 20 : 8;
    const p: Plane = {
      g: model.g, flames: model.flames, pos: pos.clone(), dir: dir.clone().normalize(), speed: boss ? 40 : team === 1 ? Math.min(87, 65 + b * 2.2) * (0.82 + 0.18 * k) : 64,
      hp: max, max, team, slot, jet: slot > 0 ? this.slotJet(slot) : null, boss, name, turn: boss ? 0.4 : team === 1 ? Math.min(1.65, 0.98 + b * 0.075) * (0.65 + 0.35 * k) : 0.95,
      fireT: rand(1, 3), missileT: rand(8, 16), breakT: 0, wander: new THREE.Vector3(), radius: boss ? 22 : 6, bank: 0, hitFlash: 0,
      target: null, retargetT: 0, dead: false,
    };
    p.g.lookAt(p.pos.clone().add(p.dir));
    this.planes.push(p);
    return p;
  }
  /** Take control of one of Jets 1-9. */
  private takeOver(p: Plane, msg = true) {
    if (this.me && this.me !== p) {
      // The jet you leave keeps flying on its own.
      const old = this.me;
      old.hp = Math.max(1, (old.hp / old.max) * 20);
      old.max = 20;
      old.g.visible = true;
    }
    const frac = p.hp / p.max;
    this.me = p;
    p.max = this.maxFor(p);
    p.hp = Math.max(1, frac * p.max);
    this.yaw = Math.atan2(p.dir.x, p.dir.z);
    this.pitch = Math.asin(THREE.MathUtils.clamp(p.dir.y, -1, 1));
    this.speed = Math.max(p.speed, 60);
    this.lockOn = null;
    this.rollT = 0;
    if (msg) {
      this.toast(`🔁 You jump into <b>${p.name}</b>${p.jet ? `: ${p.jet.emoji} ${p.jet.name}` : ""}!`, 1.8);
      this.sound("power");
    }
  }
  private switchTo(slot: number) {
    const p = this.flyable().find((j) => j.slot === slot);
    if (!p) { this.toast(`❌ Jet ${slot} got shot down!`, 1.4); this.sound("hit"); return; }
    if (p === this.me) { this.toast(`You're already flying Jet ${slot}!`, 1.2); return; }
    this.takeOver(p);
  }
  private cycleJet() {
    const list = this.flyable();
    if (list.length <= 1 && this.me) { this.toast("😬 There are no other jets you can fly!", 1.6); return; }
    if (!list.length) return;
    const i = this.me ? list.indexOf(this.me) : -1;
    this.takeOver(list[(i + 1) % list.length]);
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
    this.ui.hud = this.div({ position: "fixed", left: "14px", top: "12px", fontSize: "21px", fontWeight: "900", textShadow: sh, background: "rgba(0,0,0,0.3)", padding: "10px 16px", borderRadius: "14px", lineHeight: "1.5" });
    this.ui.teams = this.div({ position: "fixed", right: "14px", top: "12px", fontSize: "21px", fontWeight: "900", textShadow: sh, background: "rgba(0,0,0,0.3)", padding: "10px 16px", borderRadius: "14px", lineHeight: "1.5", textAlign: "right" });
    this.ui.bars = this.div({ position: "fixed", left: "14px", bottom: "14px", width: "280px", fontSize: "17px", fontWeight: "900", textShadow: sh });
    this.ui.ammo = this.div({ position: "fixed", right: "196px", bottom: "18px", fontSize: "21px", fontWeight: "900", textShadow: sh, textAlign: "right", lineHeight: "1.5" });
    this.ui.cross = this.div({ position: "fixed", width: "34px", height: "34px", marginLeft: "-17px", marginTop: "-17px", border: "3px solid rgba(255,255,255,0.9)", borderRadius: "50%", pointerEvents: "none" },
      document.body, '<div style="position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:#fff;border-radius:50%"></div>');
    this.ui.lock = this.div({ position: "fixed", width: "60px", height: "60px", marginLeft: "-30px", marginTop: "-30px", border: "3px solid #ffd23a", pointerEvents: "none", display: "none", fontSize: "13px", fontWeight: "900", textAlign: "center", textShadow: sh });
    this.ui.arrow = this.div({ position: "fixed", fontSize: "34px", pointerEvents: "none", display: "none", textShadow: sh, color: "#ff4a3a" }, document.body, "➤");
    this.ui.warn = this.div({ position: "fixed", left: "50%", top: "28%", transform: "translateX(-50%)", fontSize: "30px", fontWeight: "900", color: "#ff3a3a", textShadow: "0 0 8px #000", display: "none", textAlign: "center" });
    this.ui.toast = this.div({ position: "fixed", left: "50%", top: "14px", transform: "translateX(-50%)", fontSize: "26px", fontWeight: "900", textShadow: sh, background: "rgba(30,60,120,0.85)", padding: "10px 22px", borderRadius: "16px", border: "3px solid #fff", display: "none", textAlign: "center" });
    this.ui.radar = document.createElement("canvas");
    this.ui.radar.width = this.ui.radar.height = 170;
    Object.assign(this.ui.radar.style, { position: "fixed", right: "14px", bottom: "14px", width: "170px", height: "170px", pointerEvents: "none" });
    document.body.appendChild(this.ui.radar);
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "safe center", flexDirection: "column", gap: "12px", background: "rgba(10,25,50,0.55)", overflowY: "auto", padding: "16px 0" });
  }
  private toast(msg: string, secs = 2.6) {
    this.ui.toast.innerHTML = msg;
    this.ui.toast.style.display = "block";
    this.toastT = secs;
  }
  private button(label: string, color: string, parent: HTMLElement, onClick: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, {
      fontFamily: "inherit", fontSize: "22px", fontWeight: "900", color: "#fff", background: color, border: "3px solid #fff",
      borderRadius: "14px", padding: "12px 22px", cursor: "pointer", boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
    });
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
  private closeMenu() {
    this.ui.menu.style.display = "none";
  }

  private showTitle() {
    this.mode = "title";
    this.clearSky();
    this.titleJet = jetModel(this.def.body, this.def.accent, false, this.def.shape);
    this.scene.add(this.titleJet.g);
    this.lastPos.set(0, 160, 0);
    const m = this.openMenu();
    this.div({ fontSize: "62px", fontWeight: "900", textShadow: "0 4px 0 #2a5ad8, 0 8px 16px rgba(0,0,0,0.5)" }, m, "✈️ Sky Aces");
    this.div({ fontSize: "20px", maxWidth: "780px", textAlign: "center", lineHeight: "1.55", background: "rgba(0,0,0,0.35)", padding: "14px 20px", borderRadius: "16px" }, m,
      `<b>🟦 Your team: ${FLYABLE + WINGMEN} jets &nbsp; VS &nbsp; 🟥 Enemy team: ${ENEMIES} jets!</b><br>` +
      `You fly <b>Jet 1</b> (the jet you pick). <b>Jets 2 to 9</b> are all different kinds of jets: press <b>1</b>-<b>9</b> (or <b>Tab</b>) to jump into one. The other ${WINGMEN} wingmen fight on their own.<br>` +
      "Shoot down every enemy jet to win. If Jets 1 to 9 all go down, you jump into a random jet on your team. If your <b>whole team</b> goes down, you <b>bail out</b> 🪂<br><br>" +
      "🖱️ <b>Mouse</b> steers (click to grab it) · or <b>arrow keys</b> up/down, <b>A/D</b> turn<br>" +
      "🔫 <b>Left click</b> or <b>Space</b> guns · 🚀 <b>W</b>, <b>Right click</b> or <b>F</b> missile (wait for <b style='color:#ffd23a'>LOCKED</b>!)<br>" +
      "🎆 <b>X</b> flares (fool missiles!) · 🌀 <b>Q/E</b> barrel roll · 💨 <b>Shift</b> boost · ⏸️ <b>P</b> pause");
    this.div({ fontSize: "22px", fontWeight: "900" }, m, "Difficulty:");
    const drow = this.div({ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }, m);
    DIFFS.forEach((d, i) => {
      const b = this.button(`${d.emoji} ${d.name}`, d.color, drow, () => {
        this.diff = i;
        try { localStorage.setItem(DIFF_KEY, String(i)); } catch { /* ignore */ }
        this.showTitle();
      });
      Object.assign(b.style, { fontSize: "18px", padding: "8px 14px", opacity: i === this.diff ? "1" : "0.55", transform: i === this.diff ? "scale(1.12)" : "", border: i === this.diff ? "4px solid #ffd23a" : "3px solid #fff" });
    });
    this.div({ fontSize: "22px", fontWeight: "900" }, m, "Pick your jet:");
    const row = this.div({ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center", maxWidth: "820px" }, m);
    for (const d of JETS) {
      const hex = `#${d.accent.toString(16).padStart(6, "0")}`;
      const b = this.button(`<div style="font-size:34px">${d.emoji}</div>${d.name}<div style="font-size:13px;font-weight:normal">${d.desc}</div>` +
        `<div style="font-size:13px;font-weight:normal;margin-top:4px">❤️ ${d.hp} · 🚀 ${d.missiles} · 🎆 ${d.flares}</div>`, hex, row, () => this.start(d));
      Object.assign(b.style, { width: "175px", padding: "8px 10px", fontSize: "19px" });
    }
    const saved = this.loadProgress();
    if (saved) {
      const j = JETS.find((x) => x.id === saved.jet)!;
      const d = DIFFS[saved.diff] ?? DIFFS[1];
      const b = this.button(`▶ Continue your saved game<div style="font-size:15px;font-weight:normal">${j.emoji} ${j.name} · ${d.emoji} ${d.name} · ${saved.pick ? `Won battle ${saved.battle}!` : `Battle ${saved.battle}`} · ⭐ ${saved.score}</div>`, "#3aa84a", m, () => this.continueGame(saved));
      b.style.fontSize = "24px";
      m.insertBefore(b, m.children[1]);
    }
    if (this.best) this.div({ fontSize: "20px", fontWeight: "900" }, m, `🏆 Best score: ${this.best}`);
    this.button("⬅ All games", "#4a6a8a", m, () => (location.search = ""));
  }

  private clearSky() {
    for (const p of this.planes) this.scene.remove(p.g);
    for (const m of this.rockets) this.scene.remove(m.g);
    for (const f of this.flareList) this.scene.remove(f.m);
    for (const b of this.bits) this.scene.remove(b.m);
    this.planes = [];
    this.rockets = [];
    this.flareList = [];
    this.bits = [];
    this.shots = [];
    this.me = null;
    this.lockOn = null;
    if (this.titleJet) this.scene.remove(this.titleJet.g);
    this.titleJet = null;
    if (this.chute) this.scene.remove(this.chute);
    this.chute = null;
  }

  private battleScore = 0;
  private battleKills = 0;
  private start(d: JetDef, go = true) {
    this.def = d;
    this.maxHp = d.hp;
    this.maxMissiles = this.missiles = d.missiles;
    this.maxFlares = this.flares = d.flares;
    this.fireRate = 11 * d.guns;
    this.gunDmg = 1;
    this.reloadTime = 5;
    this.speedMul = 1;
    this.regen = 0;
    this.battle = 0;
    this.score = 0;
    this.kills = 0;
    this.closeMenu();
    if (go) this.startBattle();
  }

  /** Line up both teams and start a new battle. */
  private startBattle() {
    this.clearSky();
    this.battle++;
    const b = this.battle;
    // Your team lines up in the south, facing north: Jets 1-9 in front, wingmen behind.
    const north = new THREE.Vector3(0, 0, 1), south = new THREE.Vector3(0, 0, -1);
    let first: Plane | null = null;
    for (let i = 0; i < FLYABLE; i++) {
      const row = Math.floor(i / 5), col = i % 5;
      const p = this.addPlane(0, new THREE.Vector3((col - 2) * 34, 160 + row * 12, -1250 - row * 34), north, `Jet ${i + 1}`, i + 1);
      first ??= p;
    }
    for (let i = 0; i < WINGMEN; i++) {
      const row = Math.floor(i / 12), col = i % 12;
      this.addPlane(0, new THREE.Vector3((col - 5.5) * 36, 140 + (row % 4) * 14, -1330 - row * 36), north, `Wingman ${i + 1}`);
    }
    // The enemy team lines up in the north, facing south.
    for (let i = 0; i < ENEMIES; i++) {
      const row = Math.floor(i / 12), col = i % 12;
      this.addPlane(1, new THREE.Vector3((col - 5.5) * 36, 140 + (row % 4) * 14, 1250 + row * 36), south, `Red ${i + 1}`);
    }
    const boss = b % 3 === 0;
    if (boss) this.addPlane(1, new THREE.Vector3(0, 240, 1700), south, "Sky Fortress", 0, true);
    this.takeOver(first!, false);
    // Save by itself at the start of every battle.
    this.battleScore = this.score;
    this.battleKills = this.kills;
    this.saveProgress();
    this.boost = 1;
    this.flares = this.maxFlares;
    this.missiles = this.maxMissiles;
    this.respawnT = 0;
    this.winT = 0;
    this.mode = "play";
    this.paused = false;
    this.last = performance.now();
    this.camera.position.set(0, 170, -1280);
    this.renderer.domElement.requestPointerLock?.();
    if (boss) {
      this.toast(`⚠️ Battle ${b}: the enemy brought the SKY FORTRESS! ⚠️`, 3.5);
      this.sound("alarm");
    } else this.toast(`✈️ Battle ${b}: ${FLYABLE + WINGMEN} vs ${ENEMIES}. Go get 'em!`, 3);
  }

  private showPause() {
    this.paused = true;
    const m = this.openMenu();
    this.div({ fontSize: "56px", fontWeight: "900" }, m, "⏸️ Paused");
    const row = this.div({ display: "flex", gap: "14px" }, m);
    row.style.flexWrap = "wrap";
    row.style.justifyContent = "center";
    this.button("▶ Keep flying", "#3aa84a", row, () => this.resume());
    this.button("💾 Save", "#2a8ad8", row, () => {
      this.saveProgress();
      this.showPause();
      this.toast(`💾 Saved! You can keep going from Battle ${this.battle} any time.`, 2.5);
    });
    this.button("🔄 Start over", "#d8a03a", row, () => this.start(this.def));
    this.button("🏠 Title screen", "#d8483a", row, () => { this.saveProgress(); this.showTitle(); });
    this.div({ fontSize: "16px", opacity: "0.85" }, m, "💾 Your game also saves by itself at the start of every battle.");
  }
  /** Save your jet, difficulty, battle, score and upgrades. Continuing starts the saved battle again. */
  private saveProgress(pick = false) {
    if (!this.battle) return;
    const p: Progress = {
      jet: this.def.id, diff: this.diff, battle: this.battle, score: this.battleScore, kills: this.battleKills, pick,
      maxHp: this.maxHp, fireRate: this.fireRate, gunDmg: this.gunDmg, maxMissiles: this.maxMissiles, reloadTime: this.reloadTime,
      maxFlares: this.maxFlares, speedMul: this.speedMul, regen: this.regen,
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(p)); } catch { /* can't save */ }
  }
  private loadProgress(): Progress | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as Progress;
      return JETS.some((j) => j.id === p.jet) && p.battle > 0 ? p : null;
    } catch { return null; }
  }
  private continueGame(p: Progress) {
    this.start(JETS.find((j) => j.id === p.jet)!, false);
    this.diff = Math.min(DIFFS.length - 1, Math.max(0, p.diff));
    Object.assign(this, { maxHp: p.maxHp, fireRate: p.fireRate, gunDmg: p.gunDmg, maxMissiles: p.maxMissiles, reloadTime: p.reloadTime, maxFlares: p.maxFlares, speedMul: p.speedMul, regen: p.regen });
    this.score = p.score;
    this.kills = p.kills;
    if (p.pick) {
      // You stopped right after winning: pick your upgrade, then the next battle starts.
      this.battle = p.battle;
      this.battleScore = p.score;
      this.battleKills = p.kills;
      this.clearSky();
      this.showPick();
      return;
    }
    this.battle = p.battle - 1;
    this.startBattle();
    this.toast(`💾 Welcome back! Battle ${p.battle} · ⭐ ${p.score}`, 3);
  }
  private resume() {
    this.paused = false;
    this.closeMenu();
    this.last = performance.now();
    this.renderer.domElement.requestPointerLock?.();
  }

  private upgrades(): Upgrade[] {
    return [
      { emoji: "❤️", name: "Tougher armor", desc: "+30 max health", apply: () => (this.maxHp += 30) },
      { emoji: "🔫", name: "Faster guns", desc: "Shoot 30% faster", apply: () => (this.fireRate *= 1.3) },
      { emoji: "💥", name: "Bigger bullets", desc: "Bullets do more damage", apply: () => (this.gunDmg += 0.5) },
      { emoji: "🚀", name: "More missiles", desc: "+3 missiles", apply: () => (this.maxMissiles += 3) },
      { emoji: "⚙️", name: "Fast reload", desc: "Missiles come back faster", apply: () => (this.reloadTime *= 0.7) },
      { emoji: "🎆", name: "Extra flares", desc: "+2 flares", apply: () => (this.maxFlares += 2) },
      { emoji: "💨", name: "Bigger engine", desc: "Fly 12% faster", apply: () => (this.speedMul *= 1.12) },
      { emoji: "🔧", name: "Repair bot", desc: "Slowly fixes your jet while flying", apply: () => (this.regen += 1.2) },
    ];
  }
  private showPick() {
    this.mode = "pick";
    const left = this.team(0).length;
    const m = this.openMenu();
    this.div({ fontSize: "50px", fontWeight: "900" }, m, `🏆 Battle ${this.battle} won!`);
    this.div({ fontSize: "22px" }, m, (left ? `${left} jet${left === 1 ? "" : "s"} on your team made it. ` : "") + "Pick an upgrade for the next battle:");
    const row = this.div({ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }, m);
    for (const u of this.upgrades().sort(() => Math.random() - 0.5).slice(0, 3)) {
      const b = this.button(`<div style="font-size:46px">${u.emoji}</div>${u.name}<div style="font-size:16px;font-weight:normal">${u.desc}</div>`, "#2a5ad8", row, () => {
        u.apply();
        this.closeMenu();
        this.startBattle();
        this.sound("power");
      });
      b.style.width = "220px";
    }
    this.button("🏠 Stop fighting: save and go to the title screen", "#6a6a7a", m, () => {
      // Save the win: next time you continue, you pick your upgrade and start the next battle.
      this.battleScore = this.score;
      this.battleKills = this.kills;
      this.saveProgress(true);
      this.showTitle();
    });
  }
  private bailOut() {
    this.mode = "bail";
    this.bailT = 6;
    this.chute = buildParachute();
    this.chute.position.copy(this.lastPos);
    this.scene.add(this.chute);
    this.toast("🪂 BAIL OUT! Your whole team got shot down!", 5);
    this.sound("alarm");
    if (document.pointerLockElement) document.exitPointerLock();
  }
  private showDead() {
    this.mode = "dead";
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem(BEST_KEY, String(this.best)); } catch { /* ignore */ }
    }
    const m = this.openMenu();
    this.div({ fontSize: "56px", fontWeight: "900" }, m, "🪂 You bailed out!");
    this.div({ fontSize: "24px", textAlign: "center", lineHeight: "1.6", background: "rgba(0,0,0,0.35)", padding: "12px 22px", borderRadius: "16px" }, m,
      `Your whole team got shot down in battle <b>${this.battle}</b>.<br>✈️ Enemy jets you shot down: <b>${this.kills}</b><br>⭐ Score: <b>${this.score}</b><br>🏆 Best: <b>${this.best}</b>`);
    const row = this.div({ display: "flex", gap: "14px" }, m);
    this.button("🔄 Fly again", "#3aa84a", row, () => this.start(this.def));
    this.button("✈️ Pick a jet", "#2a5ad8", row, () => this.showTitle());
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
      if (e.code === "Tab" || e.code === "KeyC") this.cycleJet();
      if (!this.me) return;
      if (e.code === "KeyF" || e.code === "KeyW") this.fireMissile();
      if (e.code === "KeyX" || e.code === "KeyR") this.dropFlares();
      if (e.code === "KeyQ") this.barrelRoll(1);
      if (e.code === "KeyE") this.barrelRoll(-1);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouseFire = false; });
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("mousedown", (e) => {
      this.wakeAudio();
      if (this.mode !== "play" || this.paused) return;
      if (!document.pointerLockElement) c.requestPointerLock?.();
      if (e.button === 0) this.mouseFire = true;
      if (e.button === 2 && this.me) this.fireMissile();
    });
    window.addEventListener("mouseup", (e) => { if (e.button === 0) this.mouseFire = false; });
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement !== c || this.mode !== "play" || this.paused || !this.me) return;
      this.yaw -= e.movementX * 0.0022 * this.fly.turn;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022 * this.fly.turn, -1.2, 1.2);
    });
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement && this.mode === "play" && !this.paused) this.showPause();
    });
  }

  // --- Weapons ---
  private shoot(from: THREE.Vector3, dir: THREE.Vector3, speed: number, team: 0 | 1, dmg: number, byMe: boolean) {
    if (this.shots.length >= MAX_SHOTS * 2 - 4) return;
    this.shots.push({ pos: from.clone(), vel: dir.clone().multiplyScalar(speed), life: 1.6, team, dmg, byMe });
  }
  private fireGuns(me: Plane) {
    const fwd = me.dir;
    // A little aim help: bullets bend toward an enemy near the crosshair.
    let aim = fwd.clone();
    let bestA = 0.1;
    for (const e of this.planes) {
      if (e.team !== 1) continue;
      const d = e.pos.distanceTo(me.pos);
      if (d > 700) continue;
      const lead = e.pos.clone().addScaledVector(e.dir, e.speed * (d / 420)).sub(me.pos).normalize();
      const a = lead.angleTo(fwd);
      if (a < bestA) { bestA = a; aim = lead; }
    }
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.gunSide *= -1;
    const from = me.pos.clone().addScaledVector(right, this.gunSide * 2.2).addScaledVector(fwd, 3);
    aim.x += rand(-0.01, 0.01);
    aim.y += rand(-0.01, 0.01);
    this.shoot(from, aim.normalize(), 420 + this.speed, 0, this.gunDmg, true);
    this.sound("gun");
  }
  private fireMissile() {
    const me = this.me;
    if (!me) return;
    if (this.missiles <= 0) { this.toast("🚀 Out of missiles! They reload by themselves.", 1.6); return; }
    this.missiles--;
    const locked = this.lockOn && this.lockT >= 0.7 ? this.lockOn : null;
    this.launchMissile(me.pos.clone().addScaledVector(me.dir, 4).add(new THREE.Vector3(0, -1.5, 0)), me.dir, 0, locked, true);
    this.sound("missile");
  }
  private launchMissile(from: THREE.Vector3, dir: THREE.Vector3, team: 0 | 1, target: Plane | null, byMe: boolean) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(MISSILE_GEO, toon(team === 0 ? 0xf0f0f0 : 0xff4a3a));
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.6, 6), FLAME_MAT);
    f.rotation.x = -Math.PI / 2;
    f.position.z = -1.8;
    g.add(f);
    if (team === 1) g.scale.setScalar(1.6);
    g.position.copy(from);
    this.scene.add(g);
    this.rockets.push({ g, pos: from.clone(), dir: dir.clone(), speed: byMe ? 190 : 122, team, byMe, target, flare: null, life: byMe ? 5 : 7, smokeT: 0, turn: byMe ? 3.2 : 1.55 });
  }
  private dropFlares() {
    const me = this.me;
    if (!me || this.flareT > 0) return;
    if (this.flares <= 0) { this.toast("🎆 No flares left! They come back slowly.", 1.4); return; }
    this.flares--;
    this.flareT = 1;
    // Big bright flares shoot out behind and to the sides of your jet.
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(FLARE_GEO, FLARE_MAT);
      m.scale.setScalar(2.2);
      const from = me.pos.clone().addScaledVector(me.dir, -6);
      m.position.copy(from);
      this.scene.add(m);
      const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar((i % 2 ? 1 : -1) * rand(25, 55));
      const v = me.dir.clone().multiplyScalar(this.speed * 0.25).add(side).add(new THREE.Vector3(0, rand(-20, 10), 0));
      this.flareList.push({ m, pos: from, vel: v, life: 4 });
    }
    this.flareShield = 2.5;
    // Every missile chasing you goes after the flares instead!
    let fooled = 0;
    for (const r of this.rockets) if (r.target === me && !r.flare) { r.flare = pick(this.flareList); fooled++; }
    if (fooled) this.toast("🎆 The missile went for the flares!", 1.6);
    this.sound("flare");
  }
  private barrelRoll(dir: number) {
    if (this.rollT > 0) return;
    this.rollT = 0.7;
    this.rollDir = dir;
    this.sound("whoosh");
  }

  /** Something hit a jet. `bullet` hits can be dodged with a barrel roll. */
  private hurt(p: Plane, dmg: number, byMe: boolean, bullet: boolean, msg?: string) {
    if (p.dead) return;
    if (p === this.me) {
      if (bullet && this.rollT > 0) return; // barrel roll dodges bullets!
      this.hurtFlash = 0.4;
      this.shake = Math.min(1.5, this.shake + dmg / 20);
      this.sound("hit");
      if (msg) this.toast(msg, 1.4);
    }
    p.hp -= dmg;
    p.hitFlash = 0.1;
    if (p.hp <= 0) this.kill(p, byMe);
  }
  private kill(p: Plane, byMe: boolean) {
    p.dead = true;
    this.scene.remove(p.g);
    this.planes.splice(this.planes.indexOf(p), 1);
    if (this.lockOn === p) this.lockOn = null;
    const near = this.lastPos.distanceTo(p.pos) < 900;
    this.boom(p.pos, p.boss ? 5 : 1.6, near);
    if (near) this.sound("boom");
    if (p.team === 1 && byMe) {
      this.kills++;
      this.score += Math.round((p.boss ? 2000 : 100 + this.battle * 10) * this.k);
      this.toast(p.boss ? "🏆 YOU DESTROYED THE SKY FORTRESS!" : pick(["💥 Splash one!", "💥 Got him!", "💥 Enemy down!", "🔥 Nice shot!", "💥 Boom!"]), 1.5);
    } else if (p.slot > 0 && p !== this.me && this.mode === "play") {
      this.toast(`❌ Jet ${p.slot} got shot down!`, 1.4);
    }
    if (p === this.me) {
      this.me = null;
      this.lastPos.copy(p.pos);
      this.respawnT = 2.2;
      this.toast("💥 You got shot down!", 2);
    }
    if (this.mode !== "play") return;
    if (!this.team(0).length) this.bailOut();
    else if (!this.team(1).length) this.winT = 2;
  }

  /** Fire, smoke and bits flying everywhere. */
  private boom(at: THREE.Vector3, size: number, near = true) {
    const n = Math.floor((near ? 22 : 8) * Math.min(size, 3));
    for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) {
      const mat = pick(BOOM_MATS);
      const m = new THREE.Mesh(BIT_GEO, mat);
      m.position.copy(at);
      m.scale.setScalar(rand(1, 3) * size);
      this.scene.add(m);
      const v = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(10, 45) * Math.sqrt(size));
      this.bits.push({ m, vel: v, life: rand(0.6, 1.4), grow: mat === BOOM_MATS[3] ? 3 : -0.5 });
    }
  }
  private trailT = 0;
  private trail(at: THREE.Vector3) {
    if (this.bits.length >= MAX_BITS) return;
    const m = new THREE.Mesh(BIT_GEO, TRAIL_MAT);
    m.position.copy(at);
    m.scale.setScalar(0.35);
    this.scene.add(m);
    this.bits.push({ m, vel: new THREE.Vector3(), life: 0.9, grow: 1.4 });
  }
  private smoke(at: THREE.Vector3, color: THREE.Material = BOOM_MATS[3], size = 1) {
    if (this.bits.length >= MAX_BITS) return;
    const m = new THREE.Mesh(BIT_GEO, color);
    m.position.copy(at);
    m.scale.setScalar(size);
    this.scene.add(m);
    this.bits.push({ m, vel: new THREE.Vector3(rand(-1, 1), rand(0, 2), rand(-1, 1)), life: 1, grow: 2.2 });
  }

  // --- Sound ---
  private wakeAudio() {
    // Sky Aces has no sound: the sound player is never started.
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
      case "gun": this.noise(0.04, 0.05, 900); break;
      case "missile": this.noise(0.6, 0.2, 1200); this.beep(200, 600, 0.4, "sine", 0.04); break;
      case "boom": this.noise(1.1, 0.4, 600); this.beep(90, 30, 0.8, "sine", 0.25); break;
      case "hit": this.noise(0.15, 0.25, 1500); break;
      case "flare": this.beep(1200, 400, 0.5, "triangle", 0.08); break;
      case "whoosh": this.noise(0.5, 0.15, 900); break;
      case "lock": break;
      case "locked": this.beep(1800, 1800, 0.15, "sine", 0.05); break;
      case "warn": this.beep(900, 900, 0.08, "sine", 0.06); this.beep(700, 700, 0.08, "sine", 0.06, 0.1); break;
      case "alarm": for (let i = 0; i < 4; i++) this.beep(600, 900, 0.25, "sine", 0.06, i * 0.3); break;
      case "power": [523, 659, 784, 1046].forEach((f, i) => this.beep(f, f, 0.15, "triangle", 0.12, i * 0.08)); break;
    }
  }

  // --- Every frame ---
  private touch?: TouchControls;

  private frame() {
    requestAnimationFrame(() => this.frame());
    this.touch?.show(this.mode === "play" && !this.paused);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.mode === "play" && !this.paused) this.update(dt);
    else if (this.mode === "title") this.titleFly(dt);
    else if (this.mode === "bail") this.bailUpdate(dt);
    this.sky.position.copy(this.camera.position);
    this.sunGlow.position.copy(this.camera.position).addScaledVector(SUN_DIR, 5200);
    this.waves.offset.x += dt * 0.004;
    this.waves.offset.y += dt * 0.0025;
    this.updateUi(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** On the title screen the camera circles your jet as it cruises. */
  private titleFly(dt: number) {
    const j = this.titleJet;
    if (!j) return;
    this.yaw += dt * 0.15;
    this.pitch = 0;
    this.lastPos.addScaledVector(this.fwd(), 60 * dt);
    j.g.position.copy(this.lastPos);
    j.g.rotation.set(0, this.yaw, -0.25, "YXZ");
    const t = performance.now() / 4000;
    this.camera.position.set(this.lastPos.x + Math.cos(t) * 22, this.lastPos.y + 6, this.lastPos.z + Math.sin(t) * 22);
    this.camera.lookAt(this.lastPos);
  }

  private bailUpdate(dt: number) {
    this.bailT -= dt;
    const c = this.chute!;
    c.position.y = Math.max(2, c.position.y - 9 * dt);
    c.rotation.z = Math.sin(performance.now() / 600) * 0.12;
    c.rotation.y += dt * 0.3;
    const t = performance.now() / 3000;
    this.camera.position.set(c.position.x + Math.cos(t) * 24, c.position.y + 8, c.position.z + Math.sin(t) * 24);
    this.camera.lookAt(c.position.x, c.position.y + 3, c.position.z);
    for (const p of [...this.planes]) this.aiFly(p, dt);
    this.updateShots(dt);
    this.updateMissiles(dt);
    this.updateBits(dt);
    if (this.bailT <= 0) this.showDead();
  }

  private update(dt: number) {
    const me = this.me;
    if (me) this.flyMe(me, dt);
    else {
      // Shot down: in a moment you jump into the closest of Jets 1-9.
      // If they're all gone, you jump into a random jet on your team!
      this.respawnT -= dt;
      if (this.respawnT <= 0) {
        const list = this.flyable();
        if (list.length) {
          let best = list[0];
          for (const p of list) if (p.pos.distanceTo(this.lastPos) < best.pos.distanceTo(this.lastPos)) best = p;
          this.takeOver(best);
        } else {
          const team = this.team(0);
          if (team.length) {
            const p = pick(team);
            this.takeOver(p, false);
            this.toast(`🎲 Jets 1-9 are gone! You jump into a random jet: <b>${p.name}</b>`, 2.6);
            this.sound("power");
          }
        }
      }
    }
    for (const p of [...this.planes]) if (p !== this.me && !p.dead) this.aiFly(p, dt);
    const camAt = this.camera.position;
    for (const p of this.planes) if (p.hitFlash <= 0) p.g.visible = p.pos.distanceToSquared(camAt) < 3900 * 3900;
    this.updateShots(dt);
    this.updateMissiles(dt);
    this.updateBits(dt);
    if (this.winT > 0) {
      this.winT -= dt;
      if (this.winT <= 0) this.showPick();
    }
    this.updateCamera(dt);
  }

  private flyMe(me: Plane, dt: number) {
    const k = this.keys;
    const tr = 1.35 * this.fly.turn;
    let turn = 0;
    if (k.has("KeyA") || k.has("ArrowLeft")) turn += 1;
    if (k.has("KeyD") || k.has("ArrowRight")) turn -= 1;
    this.yaw += turn * tr * dt;
    if (k.has("ArrowUp")) this.pitch += tr * dt;
    if (k.has("ArrowDown")) this.pitch -= tr * dt;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.2, 1.2);
    // Turn back at the edge of the map.
    if (Math.hypot(me.pos.x, me.pos.z) > WORLD_R) {
      let d = Math.atan2(-me.pos.x, -me.pos.z) - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += Math.sign(d) * Math.min(Math.abs(d), 1.2 * dt);
      if (this.toastT <= 0) this.toast("↩️ Too far! Turning back to the battle", 1.2);
    }
    // Speed and boost.
    const boosting = (k.has("ShiftLeft") || k.has("ShiftRight")) && this.boost > 0;
    this.boost = THREE.MathUtils.clamp(this.boost + (boosting ? -0.35 : 0.15) * dt, 0, 1);
    const want = (boosting ? 125 : 72) * this.fly.speed * this.speedMul;
    this.speed += (want - this.speed) * Math.min(1, dt * 2);
    me.speed = this.speed;
    me.dir.copy(this.fwd());
    me.pos.addScaledVector(me.dir, this.speed * dt);
    // Don't crash into the water or the islands!
    const floor = this.ground(me.pos.x, me.pos.z) + 4;
    if (me.pos.y < floor) {
      me.pos.y = floor + 2;
      this.pitch = 0.5;
      for (let i = 0; i < 10; i++) this.smoke(me.pos.clone().add(new THREE.Vector3(rand(-4, 4), 0, rand(-4, 4))), floor > 6 ? BOOM_MATS[3] : SPLASH_MAT, 2);
      this.hurt(me, 25, false, false, floor > 6 ? "⛰️ Ouch! You hit an island!" : "🌊 Splash! Pull up!");
      if (me.dead) return;
    }
    if (me.pos.y > 700) me.pos.y = 700;
    this.lastPos.copy(me.pos);
    if (this.rollT > 0) this.rollT = Math.max(0, this.rollT - dt);
    // Point the jet, with a bank when turning and a spin when barrel rolling.
    this.bank += (-turn * 0.75 - this.bank) * Math.min(1, dt * 5);
    let roll = this.bank;
    if (this.rollT > 0) roll += (1 - this.rollT / 0.7) * Math.PI * 2 * this.rollDir;
    me.g.position.copy(me.pos);
    me.g.rotation.set(-this.pitch, this.yaw, roll, "YXZ");
    for (const f of me.flames) f.scale.set(1, (boosting ? 1.8 : 1) * (0.85 + Math.random() * 0.3), 1);
    // White trails off the wingtips when you boost or turn hard.
    this.trailT -= dt;
    if (this.trailT <= 0 && (boosting || Math.abs(turn) > 0 || Math.abs(this.pitch) > 0.5)) {
      this.trailT = 0.025;
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const span = 4.8 * this.fly.shape.span + 0.6;
      for (const sd of [-1, 1]) this.trail(me.pos.clone().addScaledVector(right, sd * span).addScaledVector(me.dir, -2));
    }
    me.hitFlash -= dt;
    me.g.visible = me.hitFlash > 0 ? Math.floor(me.hitFlash * 40) % 2 === 0 : true;

    // Guns, missile reload, flares.
    this.gunT -= dt;
    this.flareT -= dt;
    if ((k.has("Space") || this.mouseFire) && this.gunT <= 0) {
      this.gunT = 1 / (this.fireRate * (this.fly.guns / this.def.guns));
      this.fireGuns(me);
    }
    if (this.missiles < this.maxMissiles) {
      this.reloadT += dt;
      if (this.reloadT >= this.reloadTime) { this.reloadT = 0; this.missiles++; }
    }
    if (this.regen) me.hp = Math.min(me.max, me.hp + this.regen * dt);
    this.flareShield -= dt;
    if (this.flares < this.maxFlares) {
      this.flareRecharge += dt;
      if (this.flareRecharge >= 12) { this.flareRecharge = 0; this.flares++; }
    }
    this.updateLock(me, dt);
  }

  private updateCamera(dt: number) {
    const cam = this.camera;
    const me = this.me;
    if (me) {
      const behind = me.pos.clone().addScaledVector(me.dir, -17).add(new THREE.Vector3(0, 5, 0));
      cam.position.lerp(behind, 1 - Math.exp(-dt * 7));
      if (this.shake > 0) {
        this.shake = Math.max(0, this.shake - dt * 2);
        cam.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.shake));
      }
      cam.lookAt(me.pos.clone().addScaledVector(me.dir, 30));
    } else {
      // Watch the explosion while waiting to jump into another jet.
      const t = performance.now() / 2500;
      cam.position.lerp(new THREE.Vector3(this.lastPos.x + Math.cos(t) * 40, this.lastPos.y + 15, this.lastPos.z + Math.sin(t) * 40), 1 - Math.exp(-dt * 3));
      cam.lookAt(this.lastPos);
    }
    const fov = 70 + (this.speed - 72) * 0.15;
    if (Math.abs(cam.fov - fov) > 0.1) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  private updateLock(me: Plane, dt: number) {
    let best: Plane | null = null, bestA = 0.4;
    for (const e of this.planes) {
      if (e.team !== 1) continue;
      const to = e.pos.clone().sub(me.pos);
      if (to.length() > 650) continue;
      const a = to.normalize().angleTo(me.dir);
      if (a < bestA) { bestA = a; best = e; }
    }
    if (best !== this.lockOn) { this.lockOn = best; this.lockT = 0; }
    if (!best) return;
    const before = this.lockT;
    this.lockT += dt;
    if (before < 0.7 && this.lockT >= 0.7) this.sound("locked");
    else if (this.lockT < 0.7) {
      this.lockBeepT -= dt;
      if (this.lockBeepT <= 0) { this.lockBeepT = 0.12; this.sound("lock"); }
    }
  }

  /** The computer flies every jet you aren't flying. */
  private aiFly(p: Plane, dt: number) {
    // Pick someone on the other team to chase (enemies like to go after you).
    p.retargetT -= dt;
    if (p.retargetT <= 0 || !p.target || p.target.dead) {
      p.retargetT = rand(2, 4);
      let best: Plane | null = null, bd = Infinity;
      for (const o of this.planes) {
        if (o.team === p.team) continue;
        let d = o.pos.distanceTo(p.pos);
        if (o === this.me) d *= p.team === 1 ? (this.k > 1.5 ? 0.5 : 0.7) : 1;
        if (d < bd) { bd = d; best = o; }
      }
      p.target = best;
    }
    const tgt = p.target && !p.target.dead ? p.target : null;
    let want: THREE.Vector3;
    p.breakT -= dt;
    const toT = tgt ? tgt.pos.clone().sub(p.pos) : new THREE.Vector3();
    const dist = toT.length();
    // Smart enemies: if you get on their tail, they dodge and weave!
    const me = this.me;
    if (p.team === 1 && !p.boss && me && p.breakT <= 0 && Math.random() < dt * 1.2) {
      const fromMe = p.pos.clone().sub(me.pos);
      if (fromMe.length() < 320 && me.dir.angleTo(fromMe.normalize()) < 0.3) {
        p.breakT = rand(0.8, 1.6);
        p.wander.copy(p.pos).addScaledVector(p.dir, 150).add(new THREE.Vector3(rand(-200, 200), rand(-80, 80), rand(-200, 200)));
      }
    }
    if (tgt && !p.boss && dist < 60 && p.breakT <= 0) {
      p.breakT = rand(2, 3.5);
      p.wander.copy(p.pos).add(new THREE.Vector3(rand(-300, 300), rand(-40, 80), rand(-300, 300)));
    }
    if (p.breakT > 0) want = p.wander.clone().sub(p.pos).normalize();
    else if (tgt) want = tgt.pos.clone().addScaledVector(tgt.dir, tgt.speed * Math.min(1.5, dist / 220)).sub(p.pos).normalize();
    else want = new THREE.Vector3(Math.sin(performance.now() / 4000 + p.pos.x), 0, Math.cos(performance.now() / 4000 + p.pos.x));
    if (Math.hypot(p.pos.x, p.pos.z) > WORLD_R) want = new THREE.Vector3(-p.pos.x, 0, -p.pos.z).normalize();
    const floor = this.ground(p.pos.x, p.pos.z) + 40;
    if (p.pos.y < floor) want.y = Math.max(want.y, 0.5);
    if (p.pos.y > 500) want.y = Math.min(want.y, -0.2);
    want.normalize();
    const before = p.dir.clone();
    const ang = p.dir.angleTo(want);
    if (ang > 0.0001) p.dir.lerp(want, Math.min(1, (p.turn * dt) / ang)).normalize();
    const side = before.cross(p.dir).y;
    p.bank += ((-side / Math.max(dt, 0.001)) * 0.6 - p.bank) * Math.min(1, dt * 4);
    p.pos.addScaledVector(p.dir, p.speed * dt);
    p.g.position.copy(p.pos);
    p.g.lookAt(p.pos.clone().add(p.dir));
    p.g.rotateZ(THREE.MathUtils.clamp(p.bank, -1.2, 1.2));
    for (const f of p.flames) f.scale.y = 0.85 + Math.random() * 0.3;
    p.hitFlash -= dt;
    p.g.visible = p.hitFlash > 0 ? Math.floor(p.hitFlash * 40) % 2 === 0 : true;
    if (!tgt || this.mode !== "play") return;

    // Shooting.
    const facing = p.dir.angleTo(toT.clone().normalize());
    p.fireT -= dt;
    if (p.boss) {
      // The Sky Fortress has turrets that shoot in every direction.
      if (p.fireT <= 0 && dist < 450) {
        p.fireT = Math.max(0.12, 0.3 - this.battle * 0.01);
        const from = p.pos.clone().add(new THREE.Vector3(rand(-15, 15), rand(-4, 4), rand(-10, 10)));
        const aim = tgt.pos.clone().addScaledVector(tgt.dir, tgt.speed * (dist / 260)).sub(from).normalize();
        aim.add(new THREE.Vector3(rand(-0.05, 0.05), rand(-0.05, 0.05), rand(-0.05, 0.05))).normalize();
        this.shoot(from, aim, 260, p.team, 4, false);
      }
    } else if (p.fireT <= 0 && facing < 0.2 && dist < 320) {
      p.fireT = p.team === 1 ? 0.25 / this.k : 0.3;
      const spread = p.team === 1 ? 0.05 / this.k : 0.05;
      const aim = toT.clone().normalize().add(new THREE.Vector3(rand(-spread, spread), rand(-spread, spread), rand(-spread, spread))).normalize();
      this.shoot(p.pos.clone().addScaledVector(p.dir, 6), aim, 330, p.team, p.team === 1 ? 3 * this.k : 3, false);
    } else if (p.fireT <= 0) p.fireT = 0.1;
    // Missiles.
    p.missileT -= dt;
    if (p.missileT <= 0 && dist < 520 && (p.boss || facing < 0.6)) {
      p.missileT = p.boss ? rand(3, 5) : p.team === 0 ? rand(14, 22) : rand(9, 15) / this.k;
      this.launchMissile(p.pos.clone().addScaledVector(p.dir, 5), toT.clone().normalize(), p.team, tgt, false);
      if (tgt === this.me) this.sound("warn");
    }
  }

  private seg = new THREE.Line3();
  private close = new THREE.Vector3();
  private updateShots(dt: number) {
    const keep: Shot[] = [];
    for (const s of this.shots) {
      this.seg.start.copy(s.pos);
      s.pos.addScaledVector(s.vel, dt);
      this.seg.end.copy(s.pos);
      s.life -= dt;
      let hit = false;
      for (const p of this.planes) {
        if (p.team === s.team || p.dead) continue;
        if (Math.abs(p.pos.x - s.pos.x) > 40 || Math.abs(p.pos.z - s.pos.z) > 40) continue;
        this.seg.closestPointToPoint(p.pos, true, this.close);
        if (this.close.distanceTo(p.pos) < (p === this.me ? 4.5 : p.boss ? p.radius : 4.5)) {
          // Computer jets shooting computer jets do less damage, so the battle lasts longer.
          const dmg = p === this.me || s.byMe ? s.dmg : s.team === 1 ? 0.3 * this.k : 0.32;
          this.hurt(p, dmg, s.byMe, true);
          if (s.byMe) this.smoke(this.close.clone(), BOOM_MATS[1], 0.8);
          hit = true;
          break;
        }
      }
      if (!hit && s.life > 0 && s.pos.y > 0) keep.push(s);
    }
    this.shots = keep;
    // Draw every bullet.
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), z = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3();
    const n = [0, 0];
    for (const s of this.shots) {
      const im = this.shotMesh[s.team];
      if (n[s.team] >= MAX_SHOTS) continue;
      q.setFromUnitVectors(z, d.copy(s.vel).normalize());
      m.compose(s.pos, q, one);
      im.setMatrixAt(n[s.team]++, m);
    }
    this.shotMesh.forEach((im, t) => {
      im.count = n[t];
      im.instanceMatrix.needsUpdate = true;
    });
  }

  private updateMissiles(dt: number) {
    let incoming = false;
    for (const r of [...this.rockets]) {
      // Steer toward the target (or the flares that fooled it).
      let goal: THREE.Vector3 | null = null;
      // Missiles coming at you get fooled by flares that are still burning nearby.
      if (!r.flare && r.target === this.me && this.me && this.flareShield > 0) {
        let best: Flare | null = null, bd = 400;
        for (const f of this.flareList) { const d = f.pos.distanceTo(r.pos); if (d < bd) { bd = d; best = f; } }
        if (best) { r.flare = best; this.toast("🎆 The missile went for the flares!", 1.4); }
      }
      if (r.flare && r.flare.life > 0) goal = r.flare.pos;
      else if (!r.flare && r.target && !r.target.dead) goal = r.target.pos;
      if (goal) {
        const want = goal.clone().sub(r.pos).normalize();
        const ang = r.dir.angleTo(want);
        if (ang > 0.0001) r.dir.lerp(want, Math.min(1, (r.turn * dt) / ang)).normalize();
      }
      r.pos.addScaledVector(r.dir, r.speed * dt);
      r.g.position.copy(r.pos);
      r.g.lookAt(r.pos.clone().add(r.dir));
      r.life -= dt;
      r.smokeT -= dt;
      if (r.smokeT <= 0) { r.smokeT = r.byMe || r.target === this.me ? 0.03 : 0.1; this.smoke(r.pos.clone(), SMOKE_MAT, 0.8); }
      let pop = r.life <= 0 || r.pos.y < this.ground(r.pos.x, r.pos.z);
      if (r.target === this.me && !r.flare && this.me) incoming = true;
      if (r.flare && r.pos.distanceTo(r.flare.pos) < 6) pop = true;
      if (!pop && !r.flare) {
        // (A missile chasing flares can't hit anyone, so it can't fly through you on the way!)
        for (const p of this.planes) {
          if (p.team === r.team || p.dead) continue;
          if (p.pos.distanceTo(r.pos) < p.radius + 3) {
            const dmg = p === this.me ? (r.team === 1 ? 28 * this.k : 28) : r.byMe ? 7 : 4;
            this.hurt(p, dmg, r.byMe, false, p === this.me ? "🚀 A missile hit you! Use flares (X)!" : undefined);
            pop = true;
            break;
          }
        }
      }
      if (pop) {
        this.scene.remove(r.g);
        this.rockets.splice(this.rockets.indexOf(r), 1);
        const near = r.pos.distanceTo(this.lastPos) < 400;
        this.boom(r.pos, 0.8, near);
        if (near) this.noise(0.5, 0.25, 700);
      }
    }
    this.ui.warn.style.display = incoming && Math.floor(performance.now() / 250) % 2 === 0 ? "block" : "none";
    this.ui.warn.innerHTML = `⚠️ MISSILE INCOMING! ⚠️<br><span style="font-size:22px">Press <b>X</b> for flares, or turn hard!</span>`;
    for (const f of [...this.flareList]) {
      f.vel.y -= 15 * dt;
      f.pos.addScaledVector(f.vel, dt);
      f.m.position.copy(f.pos);
      f.life -= dt;
      f.m.scale.setScalar(1.6 + Math.random() * 1.2);
      if (Math.random() < 0.7) this.smoke(f.pos.clone(), Math.random() < 0.5 ? SPARK_MAT : SMOKE_MAT, 0.9);
      if (f.life <= 0) {
        this.scene.remove(f.m);
        this.flareList.splice(this.flareList.indexOf(f), 1);
      }
    }
  }

  private updateBits(dt: number) {
    const keep: Bit[] = [];
    for (const b of this.bits) {
      b.life -= dt;
      b.m.position.addScaledVector(b.vel, dt);
      b.vel.multiplyScalar(1 - dt * 1.5);
      b.m.scale.multiplyScalar(1 + b.grow * dt);
      if (b.life <= 0) this.scene.remove(b.m);
      else keep.push(b);
    }
    this.bits = keep;
  }

  // --- Screen ---
  private updateUi(dt: number) {
    const playing = this.mode === "play";
    const flying = playing && !!this.me;
    for (const el of [this.ui.hud, this.ui.teams, this.ui.radar]) el.style.display = playing ? "block" : "none";
    for (const el of [this.ui.bars, this.ui.cross, this.ui.ammo]) el.style.display = flying ? "block" : "none";
    if (!flying) this.ui.lock.style.display = this.ui.arrow.style.display = "none";
    if (!playing) this.ui.warn.style.display = "none";
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.ui.toast.style.display = "none";
    }
    const me = this.me;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.ui.flash.style.opacity = String(Math.min(1, this.hurtFlash * 2.5 + (me && me.hp < me.max * 0.25 && flying ? 0.35 : 0)));
    if (!playing) return;
    // Team counts, and which of Jets 1-9 are still flying.
    const blue = this.team(0).length, red = this.team(1).length;
    const alive = new Set(this.flyable().map((p) => p.slot));
    let row = "";
    for (let n = 1; n <= FLYABLE; n++) {
      const bg = me?.slot === n ? "#ffd23a" : alive.has(n) ? "#2a5ad8" : "#555";
      const fg = me?.slot === n ? "#000" : alive.has(n) ? "#fff" : "#999";
      row += `<span title="${this.slotJet(n).name}" style="display:inline-block;width:24px;height:24px;line-height:24px;margin-left:3px;border-radius:6px;font-size:16px;text-align:center;background:${bg};color:${fg};${alive.has(n) ? "" : "text-decoration:line-through"}">${n}</span>`;
    }
    this.ui.teams.innerHTML = `<span style="color:#7ab8ff">🟦 Your team: ${blue}</span><br><span style="color:#ff8a7a">🟥 Enemies: ${red}</span>` +
      `<div style="font-size:15px;margin-top:4px">Your jets (press 1-9):</div><div>${row}</div><div style="font-size:13px;letter-spacing:9px;margin-right:-6px">${Array.from({ length: FLYABLE }, (_, i) => this.slotJet(i + 1).emoji).join("")}</div>`;
    const bossE = this.planes.find((e) => e.boss);
    this.ui.hud.innerHTML = `✈️ Battle ${this.battle} · ${DIFFS[this.diff].emoji} ${DIFFS[this.diff].name} · ⭐ ${this.score}<br>💥 You shot down: ${this.kills}` +
      (me ? `<br><small>Flying: ${me.name}${me.jet ? ` · ${me.jet.emoji} ${me.jet.name}` : ""}</small>` : `<br><small>Jumping into another jet...</small>`) +
      (bossE ? `<br>🏰 Sky Fortress <span style="display:inline-block;width:150px;height:12px;background:rgba(0,0,0,0.5);border:2px solid #fff;border-radius:6px;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${(bossE.hp / bossE.max) * 100}%;background:#ff3a3a"></span></span>` : "");
    this.drawRadar();
    if (!me) return;
    const w = window.innerWidth, h = window.innerHeight;
    const toScreen = (p: THREE.Vector3) => {
      const v = p.clone().project(this.camera);
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, behind: v.z > 1 };
    };
    // Crosshair where your guns point.
    const aim = toScreen(me.pos.clone().addScaledVector(me.dir, 200));
    this.ui.cross.style.left = `${aim.x}px`;
    this.ui.cross.style.top = `${aim.y}px`;
    // Lock-on box.
    const L = this.lockOn;
    if (L) {
      const s = toScreen(L.pos);
      const locked = this.lockT >= 0.7;
      Object.assign(this.ui.lock.style, {
        display: s.behind ? "none" : "block", left: `${s.x}px`, top: `${s.y}px`, borderColor: locked ? "#ff3a3a" : "#ffd23a",
        transform: `rotate(${locked ? 45 : (this.lockT / 0.7) * 90}deg)`,
      });
      this.ui.lock.innerHTML = `<div style="transform:rotate(${locked ? -45 : -(this.lockT / 0.7) * 90}deg);margin-top:62px;color:${locked ? "#ff3a3a" : "#ffd23a"}">${locked ? "LOCKED" : "locking..."}</div>`;
    } else this.ui.lock.style.display = "none";
    // Arrow to the nearest enemy when it's off screen.
    let near: Plane | null = null, nd = Infinity;
    for (const e of this.planes) { if (e.team !== 1) continue; const d = e.pos.distanceTo(me.pos); if (d < nd) { nd = d; near = e; } }
    if (near) {
      const s = toScreen(near.pos);
      const off = s.behind || s.x < 0 || s.x > w || s.y < 0 || s.y > h;
      if (off) {
        let dx = s.x - w / 2, dy = s.y - h / 2;
        if (s.behind) { dx = -dx; dy = -dy; }
        const a = Math.atan2(dy, dx);
        Object.assign(this.ui.arrow.style, { display: "block", left: `${w / 2 + Math.cos(a) * Math.min(w, h) * 0.38 - 15}px`, top: `${h / 2 + Math.sin(a) * Math.min(w, h) * 0.38 - 20}px`, transform: `rotate(${a}rad)` });
      } else this.ui.arrow.style.display = "none";
    } else this.ui.arrow.style.display = "none";
    const bar = (frac: number, color: string) => `<div style="height:16px;background:rgba(0,0,0,0.5);border:2px solid #fff;border-radius:8px;overflow:hidden;margin:2px 0 8px"><div style="height:100%;width:${Math.max(0, frac) * 100}%;background:${color}"></div></div>`;
    this.ui.bars.innerHTML = `❤️ Health ${Math.ceil(me.hp)}/${me.max}${bar(me.hp / me.max, me.hp < me.max * 0.3 ? "#ff3a3a" : "#4ad84a")}` +
      `💨 Boost (Shift)${bar(this.boost, "#4ac8ff")}<span style="font-size:15px">🏔️ Height ${Math.round(me.pos.y)} · Speed ${Math.round(this.speed * 3)}</span>`;
    this.ui.ammo.innerHTML = `🚀 ${this.missiles}/${this.maxMissiles}<br>🎆 ${this.flares}/${this.maxFlares}${this.flareT > 0 ? " ⏳" : ""}`;
  }
  private drawRadar() {
    const c = this.ui.radar, g = c.getContext("2d")!;
    const R = 85, range = 1600;
    g.clearRect(0, 0, 170, 170);
    g.fillStyle = "rgba(10,40,20,0.65)";
    g.strokeStyle = "#7aff9a";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(R, R, R - 2, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(R, R, (R - 2) / 2, 0, Math.PI * 2);
    g.stroke();
    const yaw = this.me ? this.yaw : 0;
    const at = this.lastPos;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = -Math.cos(yaw), rz = Math.sin(yaw);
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
    for (const p of this.planes) {
      if (p === this.me) continue;
      dot(p.pos, p.boss ? "#ff00ff" : p.team === 1 ? "#ff3a3a" : p.slot > 0 ? "#ffd23a" : "#5aa8ff", p.boss ? 7 : p.slot > 0 ? 4 : 3);
    }
    for (const r of this.rockets) if (r.target === this.me && this.me) dot(r.pos, "#ffffff", 3);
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
