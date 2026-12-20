// Sky Aces: a fighter jet team battle. Your team of 25 jets against 25 enemy jets over the ocean islands.
// You can fly Jets 1 to 9 (press 1-9 or Tab to jump between them); the 16 wingmen fight on their own.
// Dogfight with guns and lock-on missiles, dodge missiles with flares and barrel rolls.
// If Jets 1 to 9 all get shot down, you bail out!

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";
import { bake } from "../dragon/models";

// --- Jets you can fly -------------------------------------------------------------------------
interface JetDef { id: string; name: string; emoji: string; desc: string; body: number; accent: number; hp: number; speed: number; turn: number; missiles: number }
const JETS: JetDef[] = [
  { id: "falcon", name: "Falcon", emoji: "🦅", desc: "Good at everything", body: 0xd8e0ea, accent: 0x2a5ad8, hp: 100, speed: 1, turn: 1, missiles: 6 },
  { id: "hornet", name: "Hornet", emoji: "🐝", desc: "Super fast and turns sharp, but fragile", body: 0xf0c030, accent: 0x2a2a2a, hp: 75, speed: 1.15, turn: 1.25, missiles: 5 },
  { id: "rhino", name: "Rhino", emoji: "🦏", desc: "Slow but super tough, with extra missiles", body: 0x5a7a4a, accent: 0xc8a050, hp: 150, speed: 0.9, turn: 0.85, missiles: 9 },
];
const FLYABLE = 9; // Jets 1-9: you can jump into these
const WINGMEN = 116; // the rest of your team flies on its own
const ENEMIES = 125;
const WING_BODY = 0x8aa8c8, WING_ACCENT = 0x2a5ad8;
const WORLD_R = 3600;
const BEST_KEY = "sky-aces-best";

interface Island { x: number; z: number; r: number; h: number }
interface Plane {
  g: THREE.Group; flames: THREE.Mesh[]; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; hp: number; max: number;
  team: 0 | 1; slot: number; boss: boolean; name: string; turn: number; fireT: number; missileT: number; breakT: number; wander: THREE.Vector3;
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
const SPLASH_MAT = glow(0xe0f4ff, 0.7);
const FLAME_MAT = glow(0xffa030, 0.85);
const MAX_SHOTS = 3000;
const MAX_BITS = 900;

// --- Models (every jet's nose points along +Z) -------------------------------------------------
function part(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, parent: THREE.Object3D, ink = true): THREE.Mesh {
  const m = ink ? inked(geo, toon(color), 1.04) : new THREE.Mesh(geo, toon(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function jetParts(body: number, accent: number): THREE.Group {
  const inner = new THREE.Group();
  part(new THREE.CylinderGeometry(0.75, 0.9, 8, 12), body, 0, 0, 0, inner).rotation.x = Math.PI / 2;
  part(new THREE.ConeGeometry(0.75, 3.2, 12), body, 0, 0, 5.6, inner).rotation.x = Math.PI / 2;
  part(new THREE.ConeGeometry(0.3, 1, 8), accent, 0, 0, 7.4, inner, false).rotation.x = Math.PI / 2;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), toon(0x6ad8ff, { emissive: 0x1a4a6a }));
  glass.scale.set(0.9, 0.8, 2.2);
  glass.position.set(0, 0.6, 2.6);
  inner.add(glass);
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(4.4, 0.18, 2.6), body, s * 2.6, -0.1, -0.6, inner).rotation.y = s * 0.42;
    part(new THREE.BoxGeometry(1.2, 0.2, 1.4), accent, s * 4.2, -0.08, -1.4, inner, false).rotation.y = s * 0.42;
    part(new THREE.BoxGeometry(0.16, 2, 1.7), accent, s * 0.65, 1.15, -3.3, inner).rotation.z = -s * 0.3;
    part(new THREE.BoxGeometry(1.9, 0.14, 1.2), body, s * 1.4, 0, -3.6, inner);
    part(new THREE.CylinderGeometry(0.16, 0.16, 1.8, 8), 0xf0f0f0, s * 2.4, -0.4, -0.2, inner, false).rotation.x = Math.PI / 2;
  }
  part(new THREE.CylinderGeometry(0.62, 0.72, 0.9, 12), 0x3a3a42, 0, 0, -4.4, inner).rotation.x = Math.PI / 2;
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
function jetModel(body: number, accent: number, boss = false): { g: THREE.Group; flames: THREE.Mesh[] } {
  const key = boss ? "boss" : `${body}|${accent}`;
  let base = modelCache.get(key);
  if (!base) {
    base = bake(boss ? fortressParts() : jetParts(body, accent));
    modelCache.set(key, base);
  }
  const g = new THREE.Group();
  g.add(base.clone());
  const flames: THREE.Mesh[] = [];
  const spots = boss ? [-6.5, -3.5, 3.5, 6.5].map((x) => [x * 3.2, -1.6, -6.4, 1.6]) : [[0, 0, -6, 1]];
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
  private engine: { o: OscillatorNode; g: GainNode } | null = null;

  private mode: "title" | "play" | "pick" | "bail" | "dead" = "title";
  private paused = false;
  private def = JETS[0];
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
    try { this.best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* no saving */ }
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    const sky = 0x9acef0;
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(sky, 700, 3800);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x3a6a8a, 1.3));
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.7);
    sun.position.set(300, 500, 200);
    this.scene.add(sun);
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
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- The world ---
  private buildWorld() {
    const s = this.scene;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000), toon(0x2a7ab8));
    sea.rotation.x = -Math.PI / 2;
    s.add(sea);
    // Islands: sandy beach, green hills, some with snowy peaks.
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const land = new THREE.Group();
    for (let i = 0; i < 95; i++) {
      const a = r() * Math.PI * 2, d = 200 + r() * 4200;
      const isl: Island = { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 60 + r() * 140, h: 25 + r() * 110 };
      this.islands.push(isl);
      const beach = new THREE.Mesh(new THREE.CylinderGeometry(isl.r * 1.08, isl.r * 1.15, 4, 20), toon(0xf0d890));
      beach.position.set(isl.x, 0, isl.z);
      land.add(beach);
      const hill = new THREE.Mesh(new THREE.ConeGeometry(isl.r, isl.h, 16, 3), toon(isl.h > 100 ? 0x6a7a5a : 0x4aa84a));
      hill.position.set(isl.x, isl.h / 2, isl.z);
      land.add(hill);
      if (isl.h > 85) {
        const snow = new THREE.Mesh(new THREE.ConeGeometry(isl.r * 0.3, isl.h * 0.3, 16), toon(0xffffff));
        snow.position.set(isl.x, isl.h * 0.85 + 0.5, isl.z);
        land.add(snow);
      }
      for (let k = 0; k < 6; k++) {
        const ta = r() * Math.PI * 2, td = isl.r * (0.6 + r() * 0.3);
        const tx = isl.x + Math.cos(ta) * td, tz = isl.z + Math.sin(ta) * td;
        const tree = new THREE.Mesh(new THREE.ConeGeometry(4, 12, 6), toon(0x2a8a3a));
        tree.position.set(tx, this.ground(tx, tz) + 5, tz);
        land.add(tree);
      }
    }
    s.add(bake(land));
    // Fluffy clouds.
    const clouds = new THREE.Group();
    const cloudMat = toon(0xffffff, { transparent: true, opacity: 0.88 });
    const puff = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 200; i++) {
      const a = r() * Math.PI * 2, d = r() * 4800;
      const cx = Math.cos(a) * d, cy = 160 + r() * 260, cz = Math.sin(a) * d;
      for (let k = 0; k < 5; k++) {
        const m = new THREE.Mesh(puff, cloudMat);
        m.scale.setScalar(14 + r() * 18);
        m.position.set(cx + (k - 2) * 16 + r() * 8, cy + r() * 8, cz + r() * 14);
        clouds.add(m);
      }
    }
    s.add(bake(clouds));
  }
  /** How high the land is here (0 over the ocean). */
  private ground(x: number, z: number): number {
    let h = 0;
    for (const i of this.islands) {
      const d = Math.hypot(x - i.x, z - i.z);
      if (d < i.r) h = Math.max(h, i.h * (1 - d / i.r));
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
      : team === 0 ? (slot > 0 ? jetModel(this.def.body, this.def.accent) : jetModel(WING_BODY, WING_ACCENT))
      : jetModel(pick([0xc83a3a, 0x8a2a2a, 0x3a3a3a]), pick([0xff6a2a, 0xffd23a, 0xd8d8d8]));
    model.g.position.copy(pos);
    if (slot > 0) model.g.add(numberTag(slot));
    this.scene.add(model.g);
    const b = this.battle;
    const max = boss ? 60 + b * 10 : team === 1 ? 9 + b : slot > 0 ? 20 : 8;
    const p: Plane = {
      g: model.g, flames: model.flames, pos: pos.clone(), dir: dir.clone().normalize(), speed: boss ? 40 : team === 1 ? Math.min(92, 70 + b * 2.5) : 64,
      hp: max, max, team, slot, boss, name, turn: boss ? 0.4 : team === 1 ? Math.min(1.8, 1.15 + b * 0.08) : 0.95,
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
    p.max = this.maxHp;
    p.hp = Math.max(1, frac * this.maxHp);
    this.yaw = Math.atan2(p.dir.x, p.dir.z);
    this.pitch = Math.asin(THREE.MathUtils.clamp(p.dir.y, -1, 1));
    this.speed = Math.max(p.speed, 60);
    this.lockOn = null;
    this.rollT = 0;
    if (msg) {
      this.toast(`🔁 You jump into <b>${p.name}</b>!`, 1.8);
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
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "16px", background: "rgba(10,25,50,0.55)" });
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
    this.titleJet = jetModel(this.def.body, this.def.accent);
    this.scene.add(this.titleJet.g);
    this.lastPos.set(0, 160, 0);
    const m = this.openMenu();
    this.div({ fontSize: "74px", fontWeight: "900", textShadow: "0 4px 0 #2a5ad8, 0 8px 16px rgba(0,0,0,0.5)" }, m, "✈️ Sky Aces");
    this.div({ fontSize: "20px", maxWidth: "780px", textAlign: "center", lineHeight: "1.55", background: "rgba(0,0,0,0.35)", padding: "14px 20px", borderRadius: "16px" }, m,
      `<b>🟦 Your team: ${FLYABLE + WINGMEN} jets &nbsp; VS &nbsp; 🟥 Enemy team: ${ENEMIES} jets!</b><br>` +
      `You can fly <b>Jets 1 to 9</b>: press <b>1</b>-<b>9</b> (or <b>Tab</b>) to jump into one. The other ${WINGMEN} wingmen fight on their own.<br>` +
      "Shoot down every enemy jet to win. If Jets 1 to 9 all get shot down, you <b>bail out</b> 🪂<br><br>" +
      "🖱️ <b>Mouse</b> steers (click to grab it) · or <b>arrow keys</b> up/down, <b>A/D</b> turn<br>" +
      "🔫 <b>Left click</b> or <b>Space</b> guns · 🚀 <b>W</b>, <b>Right click</b> or <b>F</b> missile (wait for <b style='color:#ffd23a'>LOCKED</b>!)<br>" +
      "🎆 <b>X</b> flares · 🌀 <b>Q/E</b> barrel roll · 💨 <b>Shift</b> boost · ⏸️ <b>P</b> pause");
    this.div({ fontSize: "24px", fontWeight: "900" }, m, "Pick your jet:");
    const row = this.div({ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }, m);
    for (const d of JETS) {
      const hex = `#${d.accent.toString(16).padStart(6, "0")}`;
      const b = this.button(`<div style="font-size:42px">${d.emoji}</div>${d.name}<div style="font-size:15px;font-weight:normal;max-width:190px">${d.desc}</div>` +
        `<div style="font-size:14px;font-weight:normal;margin-top:4px">❤️ ${d.hp} · 🚀 ${d.missiles}</div>`, hex, row, () => this.start(d));
      b.style.width = "230px";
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

  private start(d: JetDef) {
    this.def = d;
    this.maxHp = d.hp;
    this.maxMissiles = this.missiles = d.missiles;
    this.maxFlares = this.flares = 3;
    this.fireRate = 11;
    this.gunDmg = 1;
    this.reloadTime = 5;
    this.speedMul = 1;
    this.regen = 0;
    this.battle = 0;
    this.score = 0;
    this.kills = 0;
    this.closeMenu();
    this.startBattle();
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
    this.button("▶ Keep flying", "#3aa84a", row, () => this.resume());
    this.button("🔄 Start over", "#d8a03a", row, () => this.start(this.def));
    this.button("🏠 Pick a jet", "#d8483a", row, () => this.showTitle());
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
    this.div({ fontSize: "22px" }, m, `${left} jet${left === 1 ? "" : "s"} on your team made it. Pick an upgrade for the next battle:`);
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
  }
  private bailOut() {
    this.mode = "bail";
    this.bailT = 6;
    this.chute = buildParachute();
    this.chute.position.copy(this.lastPos);
    this.scene.add(this.chute);
    this.toast("🪂 BAIL OUT! Jets 1 to 9 are all shot down!", 5);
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
      `All your jets got shot down in battle <b>${this.battle}</b>.<br>✈️ Enemy jets you shot down: <b>${this.kills}</b><br>⭐ Score: <b>${this.score}</b><br>🏆 Best: <b>${this.best}</b>`);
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
      this.yaw -= e.movementX * 0.0022 * this.def.turn;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022 * this.def.turn, -1.2, 1.2);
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
    this.rockets.push({ g, pos: from.clone(), dir: dir.clone(), speed: byMe ? 190 : 128, team, byMe, target, flare: null, life: byMe ? 5 : 7, smokeT: 0, turn: byMe ? 3.2 : 1.75 });
  }
  private dropFlares() {
    const me = this.me;
    if (!me || this.flares <= 0 || this.flareT > 0) return;
    this.flares--;
    this.flareT = 1;
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(FLARE_GEO, glow(0xffe08a));
      m.position.copy(me.pos);
      this.scene.add(m);
      const v = me.dir.clone().multiplyScalar(this.speed * 0.4).add(new THREE.Vector3(rand(-30, 30), rand(-25, 5), rand(-30, 30)));
      this.flareList.push({ m, pos: me.pos.clone(), vel: v, life: 3 });
    }
    // Every missile chasing you goes after the flares instead!
    let fooled = 0;
    for (const r of this.rockets) if (r.target === me && !r.flare) { r.flare = this.flareList[this.flareList.length - 1]; fooled++; }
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
      this.score += p.boss ? 2000 : 100 + this.battle * 10;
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
    if (!this.flyable().length) this.bailOut();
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
    if (!this.audio) {
      try {
        this.audio = new AudioContext();
        const o = this.audio.createOscillator();
        const g = this.audio.createGain();
        o.type = "sawtooth";
        o.frequency.value = 60;
        g.gain.value = 0;
        o.connect(g).connect(this.audio.destination);
        o.start();
        this.engine = { o, g };
      } catch { /* no sound */ }
    }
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
      case "gun": this.noise(0.06, 0.12, 2500); break;
      case "missile": this.noise(0.6, 0.2, 1200); this.beep(200, 600, 0.4, "sawtooth", 0.05); break;
      case "boom": this.noise(1.1, 0.4, 600); this.beep(90, 30, 0.8, "sine", 0.25); break;
      case "hit": this.noise(0.15, 0.25, 1500); break;
      case "flare": this.beep(1200, 400, 0.5, "triangle", 0.08); break;
      case "whoosh": this.noise(0.5, 0.15, 900); break;
      case "lock": this.beep(1500, 1500, 0.05, "square", 0.05); break;
      case "locked": this.beep(1800, 1800, 0.15, "square", 0.06); break;
      case "warn": this.beep(900, 900, 0.08, "square", 0.07); this.beep(700, 700, 0.08, "square", 0.07, 0.1); break;
      case "alarm": for (let i = 0; i < 4; i++) this.beep(600, 900, 0.25, "sawtooth", 0.08, i * 0.3); break;
      case "power": [523, 659, 784, 1046].forEach((f, i) => this.beep(f, f, 0.15, "triangle", 0.12, i * 0.08)); break;
    }
  }

  // --- Every frame ---
  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.mode === "play" && !this.paused) this.update(dt);
    else if (this.mode === "title") this.titleFly(dt);
    else if (this.mode === "bail") this.bailUpdate(dt);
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
      this.respawnT -= dt;
      if (this.respawnT <= 0) {
        const list = this.flyable();
        if (list.length) {
          let best = list[0];
          for (const p of list) if (p.pos.distanceTo(this.lastPos) < best.pos.distanceTo(this.lastPos)) best = p;
          this.takeOver(best);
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
    const tr = 1.35 * this.def.turn;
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
    const want = (boosting ? 125 : 72) * this.def.speed * this.speedMul;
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
    me.hitFlash -= dt;
    me.g.visible = me.hitFlash > 0 ? Math.floor(me.hitFlash * 40) % 2 === 0 : true;

    // Guns, missile reload, flares.
    this.gunT -= dt;
    this.flareT -= dt;
    if ((k.has("Space") || this.mouseFire) && this.gunT <= 0) {
      this.gunT = 1 / this.fireRate;
      this.fireGuns(me);
    }
    if (this.missiles < this.maxMissiles) {
      this.reloadT += dt;
      if (this.reloadT >= this.reloadTime) { this.reloadT = 0; this.missiles++; }
    }
    if (this.regen) me.hp = Math.min(me.max, me.hp + this.regen * dt);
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
    if (this.engine && this.audio) {
      this.engine.o.frequency.value = 45 + this.speed * 0.5;
      this.engine.g.gain.value = me ? 0.025 : 0;
    }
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
        if (o === this.me) d *= p.team === 1 ? 0.55 : 1;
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
    if (p.team === 1 && !p.boss && me && p.breakT <= 0 && Math.random() < dt * 2) {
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
      p.fireT = p.team === 1 ? 0.2 : 0.3;
      const spread = p.team === 1 ? (tgt === this.me ? 0.035 : 0.04) : 0.05;
      const aim = toT.clone().normalize().add(new THREE.Vector3(rand(-spread, spread), rand(-spread, spread), rand(-spread, spread))).normalize();
      this.shoot(p.pos.clone().addScaledVector(p.dir, 6), aim, 330, p.team, 3, false);
    } else if (p.fireT <= 0) p.fireT = 0.1;
    // Missiles.
    p.missileT -= dt;
    if (p.missileT <= 0 && dist < 520 && (p.boss || facing < 0.6)) {
      p.missileT = p.boss ? rand(3, 5) : p.team === 0 ? rand(14, 22) : rand(7, 13);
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
          const dmg = p === this.me || s.byMe ? s.dmg : s.team === 1 ? 0.45 : 0.3;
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
      if (!pop) {
        for (const p of this.planes) {
          if (p.team === r.team || p.dead) continue;
          if (p.pos.distanceTo(r.pos) < p.radius + 3) {
            const dmg = p === this.me ? 28 : r.byMe ? 7 : 4;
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
      if (Math.random() < 0.5) this.smoke(f.pos.clone(), SMOKE_MAT, 0.6);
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
      row += `<span style="display:inline-block;width:24px;height:24px;line-height:24px;margin-left:3px;border-radius:6px;font-size:16px;text-align:center;background:${bg};color:${fg};${alive.has(n) ? "" : "text-decoration:line-through"}">${n}</span>`;
    }
    this.ui.teams.innerHTML = `<span style="color:#7ab8ff">🟦 Your team: ${blue}</span><br><span style="color:#ff8a7a">🟥 Enemies: ${red}</span>` +
      `<div style="font-size:15px;margin-top:4px">Your jets (press 1-9):</div><div>${row}</div>`;
    const bossE = this.planes.find((e) => e.boss);
    this.ui.hud.innerHTML = `✈️ Battle ${this.battle} · ⭐ ${this.score}<br>💥 You shot down: ${this.kills}` +
      (me ? `<br><small>Flying: ${me.name}</small>` : `<br><small>Jumping into another jet...</small>`) +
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
