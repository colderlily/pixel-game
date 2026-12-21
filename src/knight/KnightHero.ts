// Knight Hero: the playable Knight Quest adventure. Fight goblins, skeletons and orcs with your
// sword and shield through 4 stages, then beat the giant Shadow King.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";
import { buildKnight, buildSkeleton, pose, put, type Rig } from "./models";

const R = 22; // How far from the middle of a stage you can walk.
const SAVE_KEY = "knight-hero-save";
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

type Kind = "goblin" | "skeleton" | "archer" | "orc" | "boss";
interface KindInfo { hp: number; speed: number; dmg: number; windup: number; reach: number; size: number; coins: number; name: string }
const KINDS: Record<Kind, KindInfo> = {
  goblin: { hp: 2, speed: 4.4, dmg: 1, windup: 0.45, reach: 1.7, size: 0.6, coins: 2, name: "Goblin" },
  skeleton: { hp: 3, speed: 3.1, dmg: 1, windup: 0.55, reach: 1.9, size: 0.6, coins: 3, name: "Skeleton" },
  archer: { hp: 2, speed: 2.8, dmg: 1, windup: 0.7, reach: 0, size: 0.6, coins: 3, name: "Skeleton Archer" },
  orc: { hp: 8, speed: 2.3, dmg: 2, windup: 0.9, reach: 2.6, size: 1.1, coins: 8, name: "Orc Brute" },
  boss: { hp: 60, speed: 3.2, dmg: 2, windup: 0.8, reach: 5.5, size: 2.2, coins: 100, name: "The Shadow King" },
};

interface Stage { name: string; emoji: string; look: "forest" | "castle" | "dungeon" | "throne"; waves: Kind[][] }
const STAGES: Stage[] = [
  { name: "Moonlit Forest", emoji: "🌲", look: "forest", waves: [["goblin", "goblin", "goblin"], ["goblin", "goblin", "skeleton", "goblin"], ["goblin", "skeleton", "skeleton", "goblin", "goblin"]] },
  { name: "Castle Courtyard", emoji: "🏰", look: "castle", waves: [["skeleton", "skeleton", "archer"], ["skeleton", "goblin", "goblin", "archer", "archer"], ["orc", "skeleton", "skeleton", "archer"]] },
  { name: "Dark Dungeon", emoji: "💀", look: "dungeon", waves: [["skeleton", "skeleton", "skeleton", "skeleton"], ["archer", "archer", "skeleton", "skeleton", "orc"], ["orc", "orc", "skeleton", "archer", "archer", "goblin"]] },
  { name: "Throne of Shadows", emoji: "👑", look: "throne", waves: [["boss"]] },
];

interface Upgrade { id: "heart" | "sword" | "spin"; emoji: string; name: string; what: string; max: number; cost: (lvl: number) => number }
const UPGRADES: Upgrade[] = [
  { id: "heart", emoji: "❤️", name: "Extra Heart", what: "+1 heart", max: 5, cost: (l) => 30 + l * 30 },
  { id: "sword", emoji: "🗡️", name: "Sharper Sword", what: "Sword does +1 damage", max: 3, cost: (l) => 50 + l * 50 },
  { id: "spin", emoji: "🌀", name: "Faster Spin", what: "Spin attack is ready 1 second sooner", max: 3, cost: (l) => 40 + l * 40 },
];

interface Save { unlocked: number; coins: number; heart: number; sword: number; spin: number; won: boolean }
function loadSave(): Save {
  const base: Save = { unlocked: 0, coins: 0, heart: 0, sword: 0, spin: 0, won: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(SAVE_KEY) ?? "{}") }; } catch { return base; }
}

interface Enemy {
  kind: Kind; info: KindInfo; g: THREE.Group; rig?: Rig; warn: THREE.Mesh;
  pos: THREE.Vector3; yaw: number; hp: number; state: "walk" | "windup" | "rest";
  t: number; kb: THREE.Vector3; hurtT: number; shootT: number; strafe: number;
  // Boss only.
  move?: "sweep" | "slam" | "fire"; nextMove?: number; summoned?: boolean;
}
interface Shot { m: THREE.Mesh; vel: THREE.Vector3; life: number; dmg: number; r: number }
interface Coin { m: THREE.Mesh; vel: THREE.Vector3; potion: boolean; t: number }
interface Bit { m: THREE.Mesh; vel: THREE.Vector3; life: number; grow: number }
interface Wave { r: number; speed: number; m: THREE.Mesh }

const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPARK = glow(0xfff0a0, 0.95);
const BONE = toon(0xeee8d8);
const SHADOW = glow(0x8a4ad8, 0.85);
const GOLD = toon(0xffd23a, { emissive: 0x6a4a00 });

function buildGoblin(): THREE.Group {
  const g = new THREE.Group();
  const skin = toon(0x5aa83a), cloth = toon(0x6a4a2a);
  put(new THREE.BoxGeometry(0.6, 0.6, 0.4), cloth, 0, 0.75, 0, g);
  put(new THREE.BoxGeometry(0.55, 0.5, 0.5), skin, 0, 1.3, 0, g);
  for (const x of [-1, 1]) put(new THREE.ConeGeometry(0.1, 0.4, 4), skin, x * 0.36, 1.4, 0, g).rotation.z = -x * 1.3;
  for (const x of [-0.12, 0.12]) put(new THREE.BoxGeometry(0.1, 0.08, 0.04), glow(0xffe03a), x, 1.36, 0.26, g);
  for (const x of [-0.15, 0.15]) put(new THREE.BoxGeometry(0.16, 0.45, 0.18), skin, x, 0.23, 0, g);
  put(new THREE.BoxGeometry(0.06, 0.5, 0.04), toon(0xb8b8c0), 0.4, 0.8, 0.35, g).rotation.x = -1;
  return g;
}
function buildOrc(): THREE.Group {
  const g = new THREE.Group();
  const skin = toon(0x4a7a3a), armor = toon(0x5a4a4a);
  put(new THREE.BoxGeometry(1.2, 1.1, 0.8), armor, 0, 1.6, 0, g);
  put(new THREE.BoxGeometry(0.75, 0.7, 0.7), skin, 0, 2.5, 0.05, g);
  for (const x of [-0.18, 0.18]) put(new THREE.BoxGeometry(0.14, 0.1, 0.04), glow(0xff4a2a), x, 2.6, 0.41, g);
  for (const x of [-0.2, 0.2]) put(new THREE.ConeGeometry(0.06, 0.25, 4), BONE, x, 2.2, 0.42, g);
  for (const x of [-0.3, 0.3]) put(new THREE.BoxGeometry(0.4, 1.0, 0.45), skin, x, 0.5, 0, g);
  for (const x of [-0.8, 0.8]) put(new THREE.BoxGeometry(0.35, 1.0, 0.35), skin, x, 1.6, 0, g);
  const club = put(new THREE.CylinderGeometry(0.22, 0.1, 1.6, 8), toon(0x6a4a2a), 0.85, 1.6, 0.8, g);
  club.rotation.x = 1.1;
  return g;
}

export class KnightHero {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 1, 0.1, 600);
  private sky!: THREE.ShaderMaterial;
  private hemi = new THREE.HemisphereLight(0x8aa8e8, 0x1a1a2a, 1.1);
  private moon = new THREE.DirectionalLight(0xc8d8ff, 1.5);
  private stageGroup = new THREE.Group();
  private save = loadSave();
  private state: "menu" | "play" | "paused" | "done" = "menu";
  private stageIdx = 0;
  private wave = 0;
  private waveDelay = 0;
  private portal: THREE.Group | null = null;
  private time = 0;
  private last = performance.now();
  private audio: AudioContext | null = null;
  // The knight.
  private hero = buildKnight(false);
  private pos = new THREE.Vector3();
  private vy = 0;
  private yaw = Math.PI;
  private camYaw = 0;
  private hp = 5;
  private hurtT = 0;
  private swingT = -1;
  private swingHit = false;
  private spinT = -1;
  private spinCd = 0;
  private spinHits = 0;
  private blocking = false;
  private kb = new THREE.Vector3();
  private stageCoins = 0;
  // Things in the stage.
  private enemies: Enemy[] = [];
  private shots: Shot[] = [];
  private coins: Coin[] = [];
  private bits: Bit[] = [];
  private shockwaves: Wave[] = [];
  private keys = new Set<string>();
  private mouseDown = { left: false, right: false };
  private ui = {} as { hud: HTMLDivElement; hearts: HTMLDivElement; coins: HTMLDivElement; banner: HTMLDivElement; info: HTMLDivElement; boss: HTMLDivElement; bossFill: HTMLDivElement; spin: HTMLDivElement; menu: HTMLDivElement; red: HTMLDivElement; tip: HTMLDivElement };
  private bannerT = 0;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.add(this.hemi);
    this.moon.position.set(-30, 60, -40);
    this.scene.add(this.moon);
    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x050a20) }, bottom: { value: new THREE.Color(0x1a2a5a) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.5 + 0.05, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.7)), 1.0); }",
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), this.sky));
    const stars = new THREE.Group();
    for (let i = 0; i < 200; i++) {
      const a = rand(0, Math.PI * 2), b = rand(0.15, 1.4);
      put(BOX, glow(0xffffff), Math.cos(a) * Math.cos(b) * 450, Math.sin(b) * 450, Math.sin(a) * Math.cos(b) * 450, stars).scale.setScalar(rand(1, 2.5));
    }
    this.scene.add(bake(stars));
    const moonBall = new THREE.Mesh(new THREE.SphereGeometry(14, 20, 14), glow(0xf0f0ff));
    moonBall.position.set(-90, 160, -380);
    this.scene.add(moonBall);
    this.scene.add(this.stageGroup);
    this.scene.add(this.hero.root);
    this.buildUi();
    this.addInput();
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.buildStage(0);
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- Saving ---
  private store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* full or blocked */ } }
  private maxHp() { return 5 + this.save.heart; }
  private swordDmg() { return 1 + this.save.sword; }
  private spinWait() { return 5 - this.save.spin; }

  // --- Sound: soft and simple ---
  private wake() {
    if (!this.audio) { try { this.audio = new AudioContext(); } catch { return; } }
    if (this.audio.state === "suspended") void this.audio.resume();
  }
  private beep(f: number, to: number, dur: number, vol = 0.08, type: OscillatorType = "sine") {
    const a = this.audio;
    if (!a || a.state !== "running") return;
    const t0 = a.currentTime;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur);
  }
  private sound(k: "swing" | "hit" | "clang" | "coin" | "hurt" | "boom" | "potion" | "win") {
    switch (k) {
      case "swing": this.beep(500, 200, 0.12, 0.04); break;
      case "hit": this.beep(260, 110, 0.15, 0.1); break;
      case "clang": this.beep(1300, 1000, 0.18, 0.05, "triangle"); break;
      case "coin": this.beep(900, 1500, 0.1, 0.05); break;
      case "hurt": this.beep(220, 70, 0.3, 0.12); break;
      case "boom": this.beep(120, 35, 0.6, 0.2); break;
      case "potion": this.beep(500, 1000, 0.3, 0.06); break;
      case "win": [0, 0.15, 0.3].forEach((d, i) => setTimeout(() => this.beep(523 * (1 + i * 0.25), 523 * (1 + i * 0.25), 0.3, 0.07), d * 1000)); break;
    }
  }

  // --- Input ---
  private addInput() {
    const c = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape") { if (this.state === "play") this.pause(); return; }
      this.keys.add(e.code);
      if (this.state !== "play") return;
      if (e.code === "Space") { e.preventDefault(); this.jump(); }
      if (e.code === "KeyJ") this.attack();
      if (e.code === "KeyE" || e.code === "KeyL") this.spin();
      if (e.code.startsWith("Arrow")) e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouseDown.left = this.mouseDown.right = false; });
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("mousedown", (e) => {
      this.wake();
      if (this.state !== "play") return;
      if (document.pointerLockElement !== c) c.requestPointerLock?.();
      if (e.button === 0) { this.mouseDown.left = true; this.attack(); }
      if (e.button === 2) this.mouseDown.right = true;
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouseDown.left = false;
      if (e.button === 2) this.mouseDown.right = false;
    });
    window.addEventListener("mousemove", (e) => {
      if (this.state === "play" && document.pointerLockElement === c) this.camYaw -= e.movementX * 0.004;
    });
    document.addEventListener("pointerlockchange", () => {
      if (document.pointerLockElement !== c && this.state === "play") this.pause();
    });
  }

  // --- Stages ---
  private buildStage(i: number) {
    this.scene.remove(this.stageGroup);
    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);
    const look = STAGES[i].look;
    const sky = { forest: [0x050a20, 0x1a2a5a], castle: [0x0a0a28, 0x3a2a5a], dungeon: [0x000000, 0x0a0a14], throne: [0x10001a, 0x3a0a2a] }[look];
    (this.sky.uniforms.top.value as THREE.Color).setHex(sky[0]);
    (this.sky.uniforms.bottom.value as THREE.Color).setHex(sky[1]);
    this.scene.fog = new THREE.Fog(sky[1], 40, look === "dungeon" ? 70 : 160);
    this.hemi.intensity = look === "dungeon" ? 0.55 : 1.1;
    const still = new THREE.Group();
    const lights: THREE.Vector3[] = [];
    const ring = (n: number, r: number, fn: (x: number, z: number, a: number) => void) => {
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; fn(Math.sin(a) * r, Math.cos(a) * r, a); }
    };
    if (look === "forest") {
      put(new THREE.CircleGeometry(160, 40).rotateX(-Math.PI / 2), toon(0x2a4a3a), 0, 0, 0, still);
      for (let k = 0; k < 140; k++) {
        const a = rand(0, Math.PI * 2), r = rand(R + 3, 90), h = rand(6, 14);
        put(new THREE.CylinderGeometry(0.3, 0.4, 2, 6), toon(0x4a3020), Math.sin(a) * r, 1, Math.cos(a) * r, still);
        put(new THREE.ConeGeometry(h * 0.3, h, 7), toon(Math.random() < 0.5 ? 0x1a3a2a : 0x2a5a3a), Math.sin(a) * r, h / 2 + 1.5, Math.cos(a) * r, still);
      }
      for (let k = 0; k < 30; k++) put(new THREE.DodecahedronGeometry(rand(0.3, 0.8)), toon(0x6a6a78), rand(-R, R), 0.2, rand(-R, R), still);
      for (let k = 0; k < 60; k++) put(BOX, glow(0xc8ff6a), rand(-40, 40), rand(0.5, 3), rand(-40, 40), still).scale.setScalar(0.08);
      lights.push(new THREE.Vector3(0, 6, 0));
    } else if (look === "castle") {
      put(new THREE.CircleGeometry(160, 40).rotateX(-Math.PI / 2), toon(0x2a3a3a), 0, 0, 0, still);
      put(new THREE.CircleGeometry(R + 2, 40).rotateX(-Math.PI / 2), toon(0x6a6a74), 0, 0.02, 0, still);
      ring(36, R + 2.5, (x, z, a) => {
        const w = put(new THREE.BoxGeometry(4.2, 2.4, 1), toon(0x7a7a88), x, 1.2, z, still);
        w.rotation.y = a;
      });
      ring(8, R + 8, (x, z) => {
        put(new THREE.CylinderGeometry(3, 3.4, 14, 10), toon(0x7a7a88), x, 7, z, still);
        put(new THREE.ConeGeometry(4, 6, 10), toon(0x3a1a4a), x, 17, z, still);
        put(new THREE.BoxGeometry(0.9, 1.6, 0.2), glow(0xffc860), x * 0.88, 9, z * 0.88, still);
      });
      put(new THREE.BoxGeometry(30, 26, 14), toon(0x5a5a68), 0, 13, -R - 22, still);
      put(new THREE.ConeGeometry(12, 14, 4), toon(0x3a1a4a), 0, 33, -R - 22, still).rotation.y = Math.PI / 4;
      ring(6, R + 1.6, (x, z) => { this.torch(x, z, still); lights.push(new THREE.Vector3(x * 0.95, 3, z * 0.95)); });
    } else if (look === "dungeon") {
      put(new THREE.CircleGeometry(80, 40).rotateX(-Math.PI / 2), toon(0x2a2a34), 0, 0, 0, still);
      for (let x = -R; x <= R; x += 3) for (let z = -R; z <= R; z += 3) if (Math.random() < 0.3) put(BOX, toon(0x3a3a46), x, 0.01, z, still).scale.set(2.8, 0.04, 2.8);
      ring(28, R + 2.5, (x, z, a) => { put(new THREE.BoxGeometry(5.2, 2.2, 1.2), toon(0x4a4a56), x, 1.1, z, still).rotation.y = a; });
      ring(10, R + 6, (x, z) => put(new THREE.BoxGeometry(2.4, 20, 2.4), toon(0x3a3a46), x, 10, z, still));
      for (let k = 0; k < 18; k++) {
        const a = rand(0, Math.PI * 2), r = rand(R - 2, R + 1);
        put(new THREE.BoxGeometry(0.4, 0.15, 0.15), BONE, Math.sin(a) * r, 0.08, Math.cos(a) * r, still).rotation.y = rand(0, 3);
      }
      ring(6, R + 1.6, (x, z) => { this.torch(x, z, still); lights.push(new THREE.Vector3(x * 0.95, 3, z * 0.95)); });
      lights.push(new THREE.Vector3(0, 7, 0));
    } else {
      put(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), toon(0x1a1020), 0, 0, 0, still);
      put(new THREE.CylinderGeometry(R + 2, R + 2, 0.4, 48), toon(0x3a3046), 0, 0, 0, still);
      ring(12, R + 7, (x, z) => {
        put(new THREE.CylinderGeometry(1.2, 1.4, 14, 8), toon(0x5a5a68), x, 7, z, still);
        put(new THREE.ConeGeometry(0.8, 1.6, 6), glow(0xff3a5a, 0.9), x, 14.8, z, still);
      });
      put(new THREE.BoxGeometry(6, 8, 3), toon(0x2a1a3a), 0, 4, -R - 6, still);
      put(new THREE.BoxGeometry(7, 1, 4), toon(0xe8b830), 0, 0.5, -R - 6, still);
      lights.push(new THREE.Vector3(12, 10, 0), new THREE.Vector3(-12, 10, 0), new THREE.Vector3(0, 10, -12));
    }
    this.stageGroup.add(bake(still));
    const tint = look === "throne" ? 0xff3a5a : look === "forest" ? 0x8ab8ff : 0xff9a3a;
    for (const p of lights) {
      const l = new THREE.PointLight(tint, look === "forest" ? 3 : 8, look === "forest" ? 50 : 26, 1.2);
      l.position.copy(p);
      this.stageGroup.add(l);
    }
  }
  private torch(x: number, z: number, parent: THREE.Group) {
    const s = 0.93;
    put(new THREE.CylinderGeometry(0.1, 0.12, 1.2, 6), toon(0x5a3a1a), x * s, 2.6, z * s, parent);
    put(new THREE.ConeGeometry(0.22, 0.55, 6), glow(0xffa030, 0.95), x * s, 3.45, z * s, parent);
  }

  private startStage(i: number) {
    this.wake();
    this.stageIdx = i;
    this.buildStage(i);
    for (const e of this.enemies) this.scene.remove(e.g);
    for (const s of this.shots) this.scene.remove(s.m);
    for (const c of this.coins) this.scene.remove(c.m);
    for (const b of this.bits) this.scene.remove(b.m);
    for (const w of this.shockwaves) this.scene.remove(w.m);
    this.enemies = []; this.shots = []; this.coins = []; this.bits = []; this.shockwaves = [];
    if (this.portal) { this.scene.remove(this.portal); this.portal = null; }
    this.pos.set(0, 0, R - 5);
    this.vy = 0;
    this.yaw = Math.PI;
    this.camYaw = 0;
    this.hp = this.maxHp();
    this.hurtT = 0; this.swingT = -1; this.spinT = -1; this.spinCd = 0;
    this.kb.set(0, 0, 0);
    this.stageCoins = 0;
    this.hero.root.visible = true;
    this.wave = -1;
    this.waveDelay = 1.5;
    this.ui.menu.style.display = "none";
    this.ui.hud.style.display = "block";
    this.ui.tip.style.opacity = "1";
    this.state = "play";
    this.banner(`${STAGES[i].emoji} ${STAGES[i].name}`);
    this.renderer.domElement.requestPointerLock?.();
  }
  private nextWave() {
    const st = STAGES[this.stageIdx];
    this.wave++;
    if (this.wave >= st.waves.length) { this.openPortal(); return; }
    const kinds = st.waves[this.wave];
    if (kinds[0] === "boss") this.banner("👑 The Shadow King!");
    else this.banner(`Wave ${this.wave + 1} of ${st.waves.length}`);
    kinds.forEach((k, n) => {
      let a = rand(0, Math.PI * 2);
      for (let tries = 0; tries < 10; tries++) {
        if (Math.hypot(Math.sin(a) * (R - 2) - this.pos.x, Math.cos(a) * (R - 2) - this.pos.z) > 12) break;
        a = rand(0, Math.PI * 2);
      }
      if (k === "boss") a = Math.PI;
      setTimeout(() => { if (this.state !== "menu") this.spawn(k, Math.sin(a) * (R - 3), Math.cos(a) * (R - 3)); }, n * 350);
    });
  }
  private spawn(kind: Kind, x: number, z: number) {
    const info = KINDS[kind];
    let g: THREE.Group, rig: Rig | undefined;
    if (kind === "goblin") g = buildGoblin();
    else if (kind === "orc") g = buildOrc();
    else if (kind === "boss") { rig = buildKnight(true); g = rig.root; g.scale.setScalar(3); }
    else {
      g = buildSkeleton();
      if (kind === "archer") {
        const bow = put(new THREE.TorusGeometry(0.45, 0.04, 6, 12, Math.PI), toon(0x8a5a2a), -0.35, 1.3, 0.3, g);
        bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
      }
    }
    const warn = new THREE.Mesh(new THREE.OctahedronGeometry(kind === "boss" ? 0.25 : 0.22), glow(0xff3a3a));
    warn.position.y = kind === "boss" ? 3.2 : kind === "orc" ? 3.3 : 2.4;
    warn.visible = false;
    g.add(warn);
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.burst(new THREE.Vector3(x, 1, z), SHADOW, 10, 0.3, 4);
    this.enemies.push({ kind, info, g, rig, warn, pos: g.position, yaw: 0, hp: info.hp, state: "walk", t: 0, kb: new THREE.Vector3(), hurtT: 0, shootT: rand(1, 2.5), strafe: Math.random() < 0.5 ? -1 : 1, nextMove: 2 });
  }
  private openPortal() {
    if (this.stageIdx === STAGES.length - 1) { this.winGame(); return; }
    const p = new THREE.Group();
    put(new THREE.TorusGeometry(2, 0.25, 8, 32), glow(0xffd23a), 0, 2.3, 0, p);
    put(new THREE.CircleGeometry(1.8, 32), glow(0x8ae8ff, 0.6), 0, 2.3, 0, p);
    p.position.set(0, 0, -R + 3);
    this.scene.add(p);
    this.portal = p;
    this.banner("✨ Stage clear! Walk into the portal ✨");
  }

  // --- The knight's moves ---
  private jump() { if (this.pos.y <= 0.001) this.vy = 9.5; }
  private nearestEnemy(range: number): Enemy | null {
    let best: Enemy | null = null, bd = range;
    for (const e of this.enemies) {
      const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - e.info.size;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  private attack() {
    if (this.swingT >= 0 || this.spinT >= 0) return;
    const t = this.nearestEnemy(4.5);
    if (t) this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    this.swingT = 0;
    this.swingHit = false;
    this.sound("swing");
  }
  private spin() {
    if (this.spinCd > 0 || this.spinT >= 0) return;
    this.spinT = 0;
    this.spinHits = 0;
    this.spinCd = this.spinWait();
    this.swingT = -1;
    this.sound("swing");
  }
  private hitEnemies(arc: number, range: number, dmg: number) {
    let any = false;
    for (const e of [...this.enemies]) {
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > range + e.info.size) continue;
      if (arc < Math.PI && Math.abs(angDiff(Math.atan2(dx, dz), this.yaw)) > arc) continue;
      if (e.kind === "boss" && this.pos.y > 4) continue;
      any = true;
      this.damageEnemy(e, dmg, dx / (d || 1), dz / (d || 1));
    }
    if (any) this.sound("hit");
  }
  private damageEnemy(e: Enemy, dmg: number, nx: number, nz: number) {
    e.hp -= dmg;
    e.hurtT = 0.2;
    const push = e.kind === "boss" ? 0 : e.kind === "orc" ? 3 : 8;
    e.kb.set(nx * push, 0, nz * push);
    if (e.kind !== "boss" && e.kind !== "orc" && e.state === "windup") { e.state = "rest"; e.t = 0.4; e.warn.visible = false; }
    this.burst(e.pos.clone().setY(1.4 * (e.kind === "boss" ? 2.5 : 1)), SPARK, 6, 0.15, 5);
    if (e.hp <= 0) this.killEnemy(e);
  }
  private killEnemy(e: Enemy) {
    this.enemies.splice(this.enemies.indexOf(e), 1);
    this.scene.remove(e.g);
    const at = e.pos.clone().setY(1);
    this.burst(at, e.kind === "goblin" || e.kind === "orc" ? toon(0x5aa83a) : e.kind === "boss" ? SHADOW : BONE, e.kind === "boss" ? 60 : 14, e.kind === "boss" ? 0.6 : 0.25, e.kind === "boss" ? 14 : 6);
    const n = e.kind === "boss" ? 30 : e.info.coins;
    for (let i = 0; i < n; i++) this.dropCoin(at, false);
    if (Math.random() < (e.kind === "orc" ? 0.6 : 0.15)) this.dropCoin(at, true);
    if (e.kind === "boss") { this.sound("boom"); this.winGame(); }
  }
  private dropCoin(at: THREE.Vector3, potion: boolean) {
    const m = potion
      ? new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), glow(0xff3a5a))
      : new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), GOLD);
    m.position.copy(at);
    this.scene.add(m);
    this.coins.push({ m, vel: new THREE.Vector3(rand(-3, 3), rand(4, 7), rand(-3, 3)), potion, t: 0 });
  }
  /** Something hits the knight. `from` is where the hit comes from, to see if the shield blocks it. */
  private hurt(dmg: number, from: THREE.Vector3, blockable = true): boolean {
    if (this.hurtT > 0 || this.state !== "play") return false;
    const dir = Math.atan2(from.x - this.pos.x, from.z - this.pos.z);
    if (blockable && this.blocking && Math.abs(angDiff(dir, this.yaw)) < 1.3) {
      this.sound("clang");
      this.burst(this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 0.7, 1.4, Math.cos(this.yaw) * 0.7)), SPARK, 8, 0.12, 6);
      this.kb.set(-Math.sin(dir) * 4, 0, -Math.cos(dir) * 4);
      return false;
    }
    this.hp -= dmg;
    this.hurtT = 1;
    this.kb.set(-Math.sin(dir) * 10, 0, -Math.cos(dir) * 10);
    this.sound("hurt");
    this.ui.red.style.transition = "none";
    this.ui.red.style.opacity = "0.45";
    requestAnimationFrame(() => { this.ui.red.style.transition = "opacity 0.5s"; this.ui.red.style.opacity = "0"; });
    if (this.hp <= 0) this.die();
    return true;
  }

  // --- Each frame ---
  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    if (this.state === "play") this.update(dt);
    else if (this.state === "menu") this.camYaw += dt * 0.15;
    this.updateBits(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }
  private update(dt: number) {
    // Moving.
    const k = this.keys;
    const fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const side = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0);
    if (k.has("ArrowLeft") || k.has("KeyQ")) this.camYaw += dt * 2.2;
    if (k.has("ArrowRight") || k.has("KeyR")) this.camYaw -= dt * 2.2;
    this.blocking = (this.mouseDown.right || k.has("KeyK") || k.has("ShiftLeft") || k.has("ShiftRight")) && this.spinT < 0;
    let moving = 0;
    if (fwd || side) {
      const cf = new THREE.Vector2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
      const cr = new THREE.Vector2(-cf.y, cf.x);
      const mv = cf.multiplyScalar(fwd).add(cr.multiplyScalar(-side)).normalize();
      const speed = this.blocking ? 3 : 7.5;
      this.pos.x += mv.x * speed * dt;
      this.pos.z += mv.y * speed * dt;
      if (this.swingT < 0 && !this.blocking) this.yaw = Math.atan2(mv.x, mv.y);
      else if (this.blocking && !this.nearestEnemy(6)) this.yaw = Math.atan2(mv.x, mv.y);
      moving = 1;
    }
    if (this.blocking) {
      const t = this.nearestEnemy(8);
      if (t) this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    }
    this.pos.addScaledVector(this.kb, dt);
    this.kb.multiplyScalar(Math.max(0, 1 - dt * 8));
    this.vy -= 25 * dt;
    this.pos.y = Math.max(0, this.pos.y + this.vy * dt);
    if (this.pos.y === 0) this.vy = Math.max(0, this.vy);
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > R) { this.pos.x *= R / r; this.pos.z *= R / r; }
    // Sword swing and spin.
    if (this.swingT >= 0) {
      this.swingT += dt / 0.3;
      if (!this.swingHit && this.swingT > 0.45) { this.swingHit = true; this.hitEnemies(1.15, 2.9, this.swordDmg()); }
      if (this.swingT >= 1) { this.swingT = -1; if (this.mouseDown.left) this.attack(); }
    }
    if (this.spinT >= 0) {
      this.spinT += dt / 0.55;
      if (this.spinHits < 2 && this.spinT > (this.spinHits === 0 ? 0.3 : 0.75)) { this.spinHits++; this.hitEnemies(Math.PI, 3.6, this.swordDmg() + 1); }
      if (this.spinT >= 1) this.spinT = -1;
    }
    this.spinCd = Math.max(0, this.spinCd - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    // Look of the knight.
    const h = this.hero;
    h.root.position.copy(this.pos);
    h.root.rotation.y = this.spinT >= 0 ? this.yaw + this.spinT * Math.PI * 4 : this.yaw;
    pose(h, this.time, { run: this.pos.y > 0 ? 0.3 : moving, swing: this.swingT >= 0 ? this.swingT : undefined, spin: this.spinT >= 0 });
    if (this.blocking) { h.armL.rotation.x = -1.5; h.body.rotation.y = 0.35; }
    h.root.visible = this.hurtT <= 0 || Math.floor(this.hurtT * 14) % 2 === 0;
    if (this.fwdTipShown() && (fwd || side)) this.ui.tip.style.opacity = "0";

    this.updateEnemies(dt);
    this.updateShots(dt);
    this.updateCoins(dt);
    this.updateShockwaves(dt);
    // Waves.
    if (this.enemies.length === 0 && !this.portal && this.state === "play") {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) { this.waveDelay = 2; this.nextWave(); }
    }
    if (this.portal) {
      this.portal.rotation.y = Math.sin(this.time) * 0.3;
      if (Math.hypot(this.pos.x - this.portal.position.x, this.pos.z - this.portal.position.z) < 2) this.clearStage();
    }
    this.updateHud(dt);
  }
  private fwdTipShown() { return this.ui.tip.style.opacity !== "0"; }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z;
      const d = Math.hypot(dx, dz);
      const face = Math.atan2(dx, dz);
      e.hurtT = Math.max(0, e.hurtT - dt);
      e.t -= dt;
      if (e.kind === "boss") { this.updateBoss(e, dt, d, face); continue; }
      let speed = 0;
      if (e.kind === "archer") {
        e.yaw = face;
        if (e.state === "walk") {
          const want = d < 8 ? -1 : d > 14 ? 1 : 0;
          const sx = Math.cos(face) * e.strafe, sz = -Math.sin(face) * e.strafe;
          e.pos.x += (Math.sin(face) * want + sx * 0.6) * e.info.speed * dt;
          e.pos.z += (Math.cos(face) * want + sz * 0.6) * e.info.speed * dt;
          speed = 1;
          if (Math.random() < dt * 0.4) e.strafe *= -1;
          e.shootT -= dt;
          if (e.shootT <= 0) { e.state = "windup"; e.t = e.info.windup; e.warn.visible = true; }
        } else if (e.state === "windup" && e.t <= 0) {
          e.warn.visible = false;
          const from = e.pos.clone().setY(1.4);
          const to = this.pos.clone().setY(1.2);
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.9), toon(0xd8c8a0));
          m.position.copy(from);
          m.lookAt(to);
          this.scene.add(m);
          this.shots.push({ m, vel: to.sub(from).normalize().multiplyScalar(15), life: 3, dmg: 1, r: 0.8 });
          e.state = "rest"; e.t = 0.6; e.shootT = rand(2.2, 3.2);
        } else if (e.state === "rest" && e.t <= 0) e.state = "walk";
      } else {
        if (e.state === "walk") {
          e.yaw = face;
          if (d > e.info.reach) {
            e.pos.x += (dx / d) * e.info.speed * dt;
            e.pos.z += (dz / d) * e.info.speed * dt;
            speed = 1;
          } else { e.state = "windup"; e.t = e.info.windup; e.warn.visible = true; }
        } else if (e.state === "windup") {
          if (e.t <= 0) {
            e.warn.visible = false;
            e.state = "rest"; e.t = e.kind === "orc" ? 1.1 : 0.8;
            if (d < e.info.reach + 0.8 && Math.abs(angDiff(face, e.yaw)) < 1.2 && this.pos.y < 1.5) this.hurt(e.info.dmg, e.pos);
            if (e.kind === "orc") this.burst(e.pos.clone().add(new THREE.Vector3(Math.sin(e.yaw) * 2, 0.2, Math.cos(e.yaw) * 2)), toon(0x6a5a4a), 8, 0.2, 4);
          }
        } else if (e.t <= 0) e.state = "walk";
      }
      // Push apart so they don't stack up.
      for (const o of this.enemies) {
        if (o === e || o.kind === "boss") continue;
        const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, od = Math.hypot(ox, oz), min = e.info.size + o.info.size;
        if (od > 0.01 && od < min) { e.pos.x += (ox / od) * (min - od) * 0.5; e.pos.z += (oz / od) * (min - od) * 0.5; }
      }
      if (d < e.info.size + 0.5 && d > 0.01) { e.pos.x -= (dx / d) * (e.info.size + 0.5 - d); e.pos.z -= (dz / d) * (e.info.size + 0.5 - d); }
      e.pos.addScaledVector(e.kb, dt);
      e.kb.multiplyScalar(Math.max(0, 1 - dt * 8));
      const er = Math.hypot(e.pos.x, e.pos.z);
      if (er > R) { e.pos.x *= R / er; e.pos.z *= R / er; }
      // Look.
      e.g.rotation.y = e.yaw;
      e.g.position.y = speed ? Math.abs(Math.sin(this.time * 10)) * 0.12 : 0;
      e.g.rotation.x = e.state === "windup" ? -0.25 : e.state === "rest" && e.t > 0.5 ? 0.3 : 0;
      e.g.rotation.z = speed ? Math.sin(this.time * 10) * 0.08 : 0;
      e.warn.rotation.y += dt * 5;
      e.g.scale.setScalar(e.hurtT > 0 ? 1.12 : 1);
    }
  }

  private updateBoss(e: Enemy, dt: number, d: number, face: number) {
    const rig = e.rig!;
    if (!e.summoned && e.hp <= e.info.hp / 2) {
      e.summoned = true;
      this.banner("💀 The Shadow King calls his skeletons!");
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; this.spawn(i % 2 ? "archer" : "skeleton", Math.sin(a) * 12, Math.cos(a) * 12); }
    }
    const angry = e.hp <= e.info.hp / 2;
    let run = 0, swing: number | undefined, raise = 0;
    if (e.state === "walk") {
      e.yaw = face;
      e.nextMove! -= dt;
      if (d > 4.5) {
        e.pos.x += Math.sin(face) * e.info.speed * (angry ? 1.3 : 1) * dt;
        e.pos.z += Math.cos(face) * e.info.speed * (angry ? 1.3 : 1) * dt;
        run = 0.7;
      }
      if (e.nextMove! <= 0) {
        const r = Math.random();
        e.move = d < 6 && r < 0.5 ? "sweep" : r < 0.75 ? "slam" : "fire";
        e.state = "windup";
        e.t = e.move === "slam" ? 0.9 : e.info.windup;
        e.warn.visible = true;
        if (e.move === "slam") this.banner("⚡ SLAM! Press SPACE to jump the shockwave!");
        if (e.move === "fire") this.banner("🔥 Fireballs! Hold the shield (right click or Shift)!");
        if (e.move === "sweep") this.banner("🗡️ Big swing! Block or back away!");
      }
    } else if (e.state === "windup") {
      if (e.move === "sweep") { e.yaw = face; swing = 0; }
      else raise = 1 - Math.max(0, e.t) / 0.9;
      if (e.t <= 0) {
        e.warn.visible = false;
        e.state = "rest";
        e.t = e.move === "sweep" ? 0.6 : 1;
        if (e.move === "sweep") {
          this.sound("swing");
          if (d < e.info.reach + 0.5 && Math.abs(angDiff(face, e.yaw)) < 1.3) this.hurt(2, e.pos);
        } else if (e.move === "slam") {
          this.sound("boom");
          const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2), glow(0xb86aff, 0.85));
          m.position.set(e.pos.x, 0.15, e.pos.z);
          this.scene.add(m);
          this.shockwaves.push({ r: 1, speed: angry ? 13 : 11, m });
          this.burst(e.pos.clone().setY(0.3), SHADOW, 20, 0.3, 8);
        } else {
          const n = angry ? 7 : 5;
          for (let i = 0; i < n; i++) {
            const a = face + (i - (n - 1) / 2) * 0.22;
            const m = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), glow(0xff7a2a));
            m.position.set(e.pos.x + Math.sin(a) * 2, 3, e.pos.z + Math.cos(a) * 2);
            this.scene.add(m);
            const vel = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(10);
            vel.y = (1.2 - 3) / (d / 10 || 1);
            this.shots.push({ m, vel, life: 4, dmg: 1, r: 1 });
          }
        }
      }
    } else {
      if (e.move === "sweep") swing = Math.min(1, 1 - e.t / 0.6 + 0.3);
      if (e.t <= 0) { e.state = "walk"; e.nextMove = angry ? rand(1, 2) : rand(1.6, 2.8); }
    }
    if (d < 2.4 && d > 0.01) {
      this.pos.x = e.pos.x + (this.pos.x - e.pos.x) / d * 2.4;
      this.pos.z = e.pos.z + (this.pos.z - e.pos.z) / d * 2.4;
    }
    const er = Math.hypot(e.pos.x, e.pos.z);
    if (er > R - 2) { e.pos.x *= (R - 2) / er; e.pos.z *= (R - 2) / er; }
    rig.root.rotation.y = e.yaw;
    pose(rig, this.time * 0.7, { run, swing, raise });
    e.warn.rotation.y += dt * 5;
    rig.root.scale.setScalar(e.hurtT > 0 ? 3.1 : 3);
  }

  private updateShots(dt: number) {
    for (const s of [...this.shots]) {
      s.m.position.addScaledVector(s.vel, dt);
      if (s.m.position.y < 0.6) { s.m.position.y = 0.6; s.vel.y = 0; }
      s.life -= dt;
      const p = s.m.position;
      const hit = Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < s.r && Math.abs(p.y - (this.pos.y + 1.2)) < 1.4;
      if (hit) {
        const from = p.clone().sub(s.vel);
        const took = this.hurt(s.dmg, from);
        if (!took) this.burst(p.clone(), SPARK, 6, 0.12, 4);
      }
      if (hit || s.life <= 0) { this.scene.remove(s.m); this.shots.splice(this.shots.indexOf(s), 1); }
    }
  }
  private updateShockwaves(dt: number) {
    for (const w of [...this.shockwaves]) {
      const before = w.r;
      w.r += w.speed * dt;
      w.m.scale.setScalar(w.r);
      (w.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - w.r / (R * 2)));
      const pd = Math.hypot(this.pos.x - w.m.position.x, this.pos.z - w.m.position.z);
      if (pd > before - 0.5 && pd <= w.r + 0.5 && this.pos.y < 0.5) this.hurt(1, w.m.position, false);
      if (w.r > R * 2) { this.scene.remove(w.m); this.shockwaves.splice(this.shockwaves.indexOf(w), 1); }
    }
  }
  private updateCoins(dt: number) {
    for (const c of [...this.coins]) {
      c.t += dt;
      const p = c.m.position;
      const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      if (c.t > 0.6 && d < 5) {
        const to = this.pos.clone().setY(1).sub(p).normalize().multiplyScalar(14);
        c.vel.lerp(to, Math.min(1, dt * 8));
      } else c.vel.y -= 20 * dt;
      p.addScaledVector(c.vel, dt);
      if (p.y < 0.25) { p.y = 0.25; c.vel.y = Math.abs(c.vel.y) * 0.4; c.vel.x *= 0.8; c.vel.z *= 0.8; }
      c.m.rotation.x = Math.PI / 2;
      c.m.rotation.z += dt * 4;
      if (c.t > 0.6 && d < 1.1) {
        this.scene.remove(c.m);
        this.coins.splice(this.coins.indexOf(c), 1);
        if (c.potion) { this.hp = Math.min(this.maxHp(), this.hp + 2); this.sound("potion"); this.banner("🧪 +2 hearts!"); }
        else { this.save.coins++; this.stageCoins++; this.sound("coin"); }
      }
    }
  }
  private burst(at: THREE.Vector3, mat: THREE.Material, n: number, size: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(BOX, mat);
      m.position.copy(at);
      m.scale.setScalar(size);
      this.scene.add(m);
      this.bits.push({ m, vel: new THREE.Vector3(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).multiplyScalar(speed), life: rand(0.5, 0.9), grow: 0 });
    }
  }
  private updateBits(dt: number) {
    for (const b of [...this.bits]) {
      b.life -= dt;
      b.vel.y -= 15 * dt;
      b.m.position.addScaledVector(b.vel, dt);
      if (b.m.position.y < 0.05) { b.m.position.y = 0.05; b.vel.multiplyScalar(0.5); }
      b.m.rotation.x += dt * 6;
      if (b.life <= 0) { this.scene.remove(b.m); this.bits.splice(this.bits.indexOf(b), 1); }
    }
  }
  private updateCamera(dt: number) {
    const target = this.pos.clone().setY(this.pos.y * 0.5 + 1.6);
    const boss = this.enemies.find((e) => e.kind === "boss");
    const dist = boss ? 12 : 9.5;
    const want = target.clone().add(new THREE.Vector3(Math.sin(this.camYaw) * dist, boss ? 7.5 : 6, Math.cos(this.camYaw) * dist));
    this.camera.position.lerp(want, Math.min(1, dt * 8));
    this.camera.lookAt(target);
  }

  // --- Ending a stage ---
  private clearStage() {
    this.state = "done";
    this.save.unlocked = Math.max(this.save.unlocked, this.stageIdx + 1);
    this.store();
    this.sound("win");
    document.exitPointerLock?.();
    const next = this.stageIdx + 1;
    this.menu(`<div style="font-size:52px">✨ Stage clear! ✨</div><div style="font-size:24px">${STAGES[this.stageIdx].emoji} ${STAGES[this.stageIdx].name} · 🪙 +${this.stageCoins} coins</div>`, [
      [`▶ Next: ${STAGES[next].emoji} ${STAGES[next].name}`, "#2a8a3a", () => this.startStage(next)],
      ["🛒 Shop", "#a87a1a", () => this.showShop(() => this.clearStageMenuAgain(next))],
      ["🏠 Menu", "#3a4a6a", () => this.showTitle()],
    ]);
  }
  private clearStageMenuAgain(next: number) {
    this.menu(`<div style="font-size:44px">Ready for the next stage?</div>`, [
      [`▶ ${STAGES[next].emoji} ${STAGES[next].name}`, "#2a8a3a", () => this.startStage(next)],
      ["🏠 Menu", "#3a4a6a", () => this.showTitle()],
    ]);
  }
  private winGame() {
    if (this.state !== "play") return;
    this.state = "done";
    this.save.won = true;
    this.save.unlocked = STAGES.length - 1;
    this.store();
    for (const e of [...this.enemies]) { this.scene.remove(e.g); this.burst(e.pos.clone().setY(1), BONE, 10, 0.25, 6); }
    this.enemies = [];
    this.sound("win");
    document.exitPointerLock?.();
    setTimeout(() => this.menu(`<div style="font-size:56px">👑 YOU WIN! 👑</div><div style="font-size:24px">You beat the Shadow King and brought back the light!<br>🪙 +${this.stageCoins} coins this fight</div>`, [
      ["⚔️ Fight him again", "#8a1a2a", () => this.startStage(STAGES.length - 1)],
      ["🏠 Menu", "#3a4a6a", () => this.showTitle()],
    ]), 1500);
  }
  private die() {
    this.state = "done";
    this.store();
    this.hero.root.visible = true;
    this.hero.root.rotation.z = Math.PI / 2;
    this.hero.root.position.y = 0.4;
    document.exitPointerLock?.();
    setTimeout(() => {
      this.hero.root.rotation.z = 0;
      this.menu(`<div style="font-size:52px">💔 You fell!</div><div style="font-size:22px">You keep the 🪙 ${this.stageCoins} coins you picked up. Buy upgrades and try again!</div>`, [
        ["🔁 Try again", "#2a8a3a", () => this.startStage(this.stageIdx)],
        ["🛒 Shop", "#a87a1a", () => this.showShop(() => this.die2())],
        ["🏠 Menu", "#3a4a6a", () => this.showTitle()],
      ]);
    }, 1200);
  }
  private die2() {
    this.menu(`<div style="font-size:44px">Ready?</div>`, [
      ["🔁 Try again", "#2a8a3a", () => this.startStage(this.stageIdx)],
      ["🏠 Menu", "#3a4a6a", () => this.showTitle()],
    ]);
  }
  private pause() {
    this.state = "paused";
    this.keys.clear();
    this.mouseDown.left = this.mouseDown.right = false;
    this.menu(`<div style="font-size:52px">⏸ Paused</div>`, [
      ["▶ Keep playing", "#2a8a3a", () => this.resume()],
      ["🏠 Quit to menu", "#3a4a6a", () => this.showTitle()],
    ]);
  }
  private resume() {
    this.ui.menu.style.display = "none";
    this.state = "play";
    this.last = performance.now();
    this.renderer.domElement.requestPointerLock?.();
  }

  // --- Screens ---
  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', sans-serif", color: "#fff", ...style });
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }
  private button(label: string, color: string, parent: HTMLElement, onClick: () => void, disabled = false) {
    const b = document.createElement("button");
    b.innerHTML = label;
    b.disabled = disabled;
    Object.assign(b.style, { fontFamily: "inherit", fontSize: "22px", fontWeight: "900", color: "#fff", background: disabled ? "#444" : color, border: "3px solid #e8c860", borderRadius: "14px", padding: "10px 22px", cursor: disabled ? "default" : "pointer", boxShadow: "0 4px 10px rgba(0,0,0,0.4)", textShadow: "0 1px 3px #000", minWidth: "320px", opacity: disabled ? "0.6" : "1" });
    b.onclick = () => { this.wake(); onClick(); };
    parent.appendChild(b);
  }
  private menu(html: string, buttons: [string, string, () => void, boolean?][]) {
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.div({ fontWeight: "900", textShadow: "0 4px 0 #6a1a2a, 0 8px 16px rgba(0,0,0,0.6)", color: "#f8e8b0" }, m, html);
    for (const [label, color, fn, off] of buttons) this.button(label, color, m, fn, off);
  }
  private buildUi() {
    this.ui.red = this.div({ position: "fixed", inset: "0", background: "radial-gradient(transparent 40%, #ff0000)", opacity: "0", pointerEvents: "none", zIndex: "2" });
    const hud = (this.ui.hud = this.div({ position: "fixed", inset: "0", pointerEvents: "none", display: "none", zIndex: "3", textShadow: "0 2px 4px #000" }));
    this.ui.hearts = this.div({ position: "absolute", left: "16px", top: "12px", fontSize: "30px" }, hud);
    this.ui.coins = this.div({ position: "absolute", right: "16px", top: "12px", fontSize: "28px", fontWeight: "900" }, hud);
    this.ui.info = this.div({ position: "absolute", left: "16px", top: "56px", fontSize: "20px", fontWeight: "700" }, hud);
    this.ui.banner = this.div({ position: "absolute", left: "0", right: "0", top: "22%", textAlign: "center", fontSize: "min(6vw,44px)", fontWeight: "900", opacity: "0", transition: "opacity 0.4s", color: "#f8e8b0" }, hud);
    this.ui.boss = this.div({ position: "absolute", left: "50%", top: "14px", width: "min(60vw,520px)", transform: "translateX(-50%)", display: "none", textAlign: "center", fontWeight: "900", fontSize: "20px" }, hud, "👑 The Shadow King");
    const bar = this.div({ height: "16px", background: "#2a0a1a", border: "2px solid #e8c860", borderRadius: "8px", overflow: "hidden", marginTop: "4px" }, this.ui.boss);
    this.ui.bossFill = this.div({ height: "100%", width: "100%", background: "linear-gradient(#c86aff,#6a1aa8)" }, bar);
    this.ui.spin = this.div({ position: "absolute", left: "50%", bottom: "16px", transform: "translateX(-50%)", fontSize: "20px", fontWeight: "900", padding: "6px 16px", borderRadius: "12px", background: "rgba(0,0,0,0.4)" }, hud);
    this.ui.tip = this.div({ position: "absolute", left: "50%", bottom: "60px", transform: "translateX(-50%)", fontSize: "18px", textAlign: "center", background: "rgba(0,0,0,0.5)", padding: "8px 16px", borderRadius: "12px", transition: "opacity 2s 3s", lineHeight: "1.5" }, hud,
      "WASD move · Mouse or ←→ turn the camera · Click or J = sword<br>Right click or Shift = shield · Space = jump · E = spin attack · Esc = pause");
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px", background: "rgba(10,10,30,0.6)", zIndex: "5", textAlign: "center" });
  }
  private hudCache = "";
  private updateHud(dt: number) {
    const max = this.maxHp();
    const hearts = "❤️".repeat(Math.max(0, this.hp)) + "🖤".repeat(Math.max(0, max - this.hp));
    const st = STAGES[this.stageIdx];
    const info = this.portal ? "Go to the ✨ portal!" : `${st.emoji} ${st.name} · Wave ${Math.max(1, this.wave + 1)}/${st.waves.length} · Enemies: ${this.enemies.length}`;
    const spin = this.spinCd > 0 ? `🌀 Spin attack in ${Math.ceil(this.spinCd)}…` : "🌀 Spin attack ready! (E)";
    const key = hearts + info + spin + this.save.coins;
    if (key !== this.hudCache) {
      this.hudCache = key;
      this.ui.hearts.textContent = hearts;
      this.ui.info.textContent = info;
      this.ui.spin.textContent = spin;
      this.ui.coins.textContent = `🪙 ${this.save.coins}`;
    }
    const boss = this.enemies.find((e) => e.kind === "boss");
    this.ui.boss.style.display = boss ? "block" : "none";
    if (boss) this.ui.bossFill.style.width = `${(boss.hp / boss.info.hp) * 100}%`;
    this.bannerT -= dt;
    this.ui.banner.style.opacity = this.bannerT > 0 ? "1" : "0";
  }
  private banner(text: string) {
    this.ui.banner.textContent = text;
    this.bannerT = 2.6;
  }
  private showTitle() {
    this.state = "menu";
    document.exitPointerLock?.();
    this.ui.hud.style.display = "none";
    for (const e of this.enemies) this.scene.remove(e.g);
    this.enemies = [];
    this.hero.root.position.set(0, 0, 0);
    this.hero.root.rotation.set(0, 0, 0);
    this.pos.set(0, 0, 0);
    pose(this.hero, 0, { idle: true });
    const s = this.save;
    this.menu(`<div style="font-size:min(12vw,72px)">⚔️ Knight Hero</div><div style="font-size:20px;font-weight:600;text-shadow:0 2px 4px #000;color:#fff">Fight through 4 stages and beat the Shadow King! ${s.won ? "👑 You already won!" : ""}<br>🪙 ${s.coins} coins</div>`, [
      ...STAGES.map((st, i): [string, string, () => void, boolean] => [i <= s.unlocked ? `${st.emoji} ${i + 1}. ${st.name}` : `🔒 ${i + 1}. ${st.name}`, i === 3 ? "#6a1a8a" : "#8a1a2a", () => this.startStage(i), i > s.unlocked]),
      ["🛒 Shop", "#a87a1a", () => this.showShop(() => this.showTitle())],
      ["⬅ All games", "#3a4a6a", () => { location.search = ""; }],
    ]);
  }
  private showShop(back: () => void) {
    const s = this.save;
    const items = UPGRADES.map((u): [string, string, () => void, boolean] => {
      const lvl = s[u.id];
      if (lvl >= u.max) return [`${u.emoji} ${u.name} · MAX ✅`, "#2a6a3a", () => {}, true];
      const cost = u.cost(lvl);
      return [`${u.emoji} ${u.name} (${lvl}/${u.max}) · 🪙 ${cost}<br><span style="font-size:15px;font-weight:600">${u.what}</span>`, "#a87a1a", () => {
        if (s.coins < cost) return;
        s.coins -= cost;
        s[u.id]++;
        this.store();
        this.sound("coin");
        this.showShop(back);
      }, s.coins < cost];
    });
    this.menu(`<div style="font-size:48px">🛒 Shop</div><div style="font-size:24px">🪙 ${s.coins} coins</div>`, [...items, ["⬅ Back", "#3a4a6a", back]]);
  }
  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
