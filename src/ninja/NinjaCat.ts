// Ninja Cat: a 3D platformer. Sneak past guards, wall jump up tall walls, slash with two swords,
// throw ninja stars, find 3 gold balls in each level and beat Shogun Stomp.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";
import { LEVELS, type Kit, type Level, type V3 } from "./levels";

/** How far the camera looks down at the cat when a level starts. */
const START_PITCH = 0.38;
const GRAVITY = 32;
const JUMP = 12.5;
const DOUBLE_JUMP = 11;
const WALL_JUMP = 12.5;
const WALL_PUSH = 8.5;
const RUN = 8;
const SNEAK = 3.6;
const DASH = 18;
const R = 0.4;
const H = 1.1;
const MAX_HEARTS = 3;
const SAVE_KEY = "ninja-cat-save";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Solid { x: number; y: number; z: number; hx: number; hy: number; hz: number; mesh: THREE.Object3D; move?: { bx: number; by: number; bz: number; dx: number; dy: number; dz: number; period: number }; dX: number; dY: number; dZ: number; crate?: boolean }
type DogState = "patrol" | "alert" | "chase" | "search" | "dizzy" | "ko";
interface Dog {
  g: THREE.Group; body: THREE.Group; head: THREE.Object3D; arm: THREE.Object3D; legs: THREE.Object3D[]; cone: THREE.Mesh; coneMat: THREE.MeshBasicMaterial; mark: THREE.Sprite;
  x: number; y: number; z: number; ax: number; az: number; bx: number; bz: number; toB: boolean; facing: number; state: DogState; t: number;
  box: { x0: number; x1: number; z0: number; z1: number }; walk: number; seenT: number;
}
interface Star { m: THREE.Object3D; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; stuck: boolean }
interface Pick { m: THREE.Object3D; x: number; y: number; z: number; kind: "fish" | "bell"; index: number; taken: boolean }
interface Bit { m: THREE.Mesh; vx: number; vy: number; vz: number; life: number }
interface Hint { x: number; y: number; z: number; r: number; text: string; shown: boolean }
interface Check { x: number; y: number; z: number; flame: THREE.Mesh; on: boolean }
interface Boss {
  g: THREE.Group; body: THREE.Group; head: THREE.Object3D; legs: THREE.Object3D[]; x: number; y: number; z: number; vy: number; facing: number; hp: number;
  state: "wait" | "growl" | "charge" | "tired" | "dizzy" | "leap" | "slam" | "hurt" | "dead"; t: number; dx: number; dz: number; hurtT: number; tx: number; tz: number;
  ring?: { mesh: THREE.Mesh; r: number; x: number; z: number }; target: THREE.Mesh;
}
interface Save { done: boolean[]; bells: boolean[][]; ninja: boolean[]; bestFish: number[]; skin: number }
interface Skin { name: string; emoji: string; need: number; fur: number; belly: number; mask: number }

const SKINS: Skin[] = [
  { name: "Midnight", emoji: "🐈‍⬛", need: 0, fur: 0x2a2a34, belly: 0x4a4a58, mask: 0xd83a3a },
  { name: "Ginger", emoji: "🧡", need: 3, fur: 0xe8892a, belly: 0xffe0b0, mask: 0x2a2a3a },
  { name: "Snowball", emoji: "🤍", need: 6, fur: 0xf4f4f8, belly: 0xffffff, mask: 0x3a7ad8 },
  { name: "Smoky", emoji: "🩶", need: 10, fur: 0x8a8a98, belly: 0xc8c8d0, mask: 0x8a3ad8 },
  { name: "Sandy", emoji: "💛", need: 16, fur: 0xd8b87a, belly: 0xfff0d0, mask: 0x2a8a4a },
  { name: "Minty", emoji: "💚", need: 32, fur: 0x8ae8c8, belly: 0xe8fff4, mask: 0xd83a8a },
  { name: "Cosmic", emoji: "🌌", need: 42, fur: 0x4a3a9a, belly: 0x8a7ae8, mask: 0xffd83a },
  { name: "Golden", emoji: "👑", need: 55, fur: 0xffc83a, belly: 0xfff2a8, mask: 0xffffff },
];

function put<T extends THREE.Object3D>(p: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  p.add(o);
  return o;
}
const sph = (r: number) => new THREE.SphereGeometry(r, 16, 12);

function textSprite(text: string, color: string, size = 1): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  if (x) {
    x.font = "bold 100px sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.lineWidth = 12;
    x.strokeStyle = "#000";
    x.strokeText(text, 64, 70);
    x.fillStyle = color;
    x.fillText(text, 64, 70);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.setScalar(size);
  s.renderOrder = 10;
  return s;
}

// --- Models -------------------------------------------------------------------------------

interface CatRig { root: THREE.Group; body: THREE.Group; head: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[]; tail: THREE.Object3D[]; ribbons: THREE.Object3D[]; swoosh: THREE.Mesh }

/** A katana: blade, guard and handle. It points along +y from the hand. */
function katana(): THREE.Group {
  const k = new THREE.Group();
  put(k, new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.05), toon(0x2a1a2a)), 0, 0, 0);
  put(k, new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), toon(0xd8a82a)), 0, 0.12, 0);
  put(k, inked(new THREE.BoxGeometry(0.03, 0.85, 0.07), toon(0xe8eef8, { emissive: 0x3a3a4a }), 1.08), 0, 0.56, 0);
  return k;
}

/** The hero: a ninja cat standing up, in a dark ninja suit with a hood, holding two swords. */
function buildCat(s: Skin): CatRig {
  const root = new THREE.Group();
  const body = put(root, new THREE.Group(), 0, 0, 0);
  const fur = toon(s.fur), belly = toon(s.belly), mask = toon(s.mask), suit = toon(0x1e1e2e), suit2 = toon(0x2e2e44);
  // Legs with wrapped ankles.
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.14, 0.14]) {
    const piv = put(body, new THREE.Group(), x, 0.42, 0);
    put(piv, inked(new THREE.CylinderGeometry(0.09, 0.08, 0.34, 8), suit), 0, -0.17, 0);
    put(piv, new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 8), suit2), 0, -0.3, 0);
    put(piv, inked(sph(0.1), fur), 0, -0.38, 0.05).scale.set(1, 0.6, 1.4);
    legs.push(piv);
  }
  // Ninja suit with a belt.
  put(body, inked(sph(0.3), suit), 0, 0.66, 0).scale.set(1, 1.15, 0.85);
  put(body, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.05), suit2), 0, 0.72, 0.24, -0.1, 0, 0);
  put(body, new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 8, 20), mask), 0, 0.52, 0, Math.PI / 2);
  put(body, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.04), mask), 0.12, 0.42, 0.26, 0, 0, 0.3);
  // Two sword sheaths crossed on the back.
  for (const sx of [-1, 1]) put(body, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.07), toon(0x4a2a2a)), sx * 0.1, 0.8, -0.27, 0.15, 0, sx * 0.6);
  // Head: a hood covers it, the face shows through the opening.
  const head = put(body, new THREE.Group(), 0, 1.16, 0.02);
  put(head, inked(sph(0.32), suit), 0, 0, 0);
  put(head, new THREE.Mesh(sph(0.3), fur), 0, 0.02, 0.06).scale.set(1, 0.42, 1);
  put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 22, 1, true), mask), 0, 0.16, 0);
  for (const sx of [-1, 1]) {
    put(head, new THREE.Mesh(sph(0.075), glow(0xffffff)), sx * 0.11, 0.03, 0.29);
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.09, 0.02), glow(0x1a6a1a)), sx * 0.11, 0.03, 0.36);
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.02), glow(0x1a1a1a)), sx * 0.12, 0.12, 0.31, 0, 0, -sx * 0.3);
    put(head, inked(new THREE.ConeGeometry(0.12, 0.26, 4), suit), sx * 0.18, 0.3, -0.02, 0, 0, -sx * 0.35);
    put(head, new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), belly), sx * 0.175, 0.3, 0.03, 0, 0, -sx * 0.35);
    for (const dy of [-0.06, -0.1]) put(head, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.012), glow(0xffffff)), sx * 0.3, dy, 0.2, 0, 0, sx * (dy + 0.08));
  }
  put(head, new THREE.Mesh(sph(0.035), glow(0xff8ab0)), 0, -0.04, 0.33);
  const ribbons: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    const piv = put(head, new THREE.Group(), sx * 0.05, 0.16, -0.32);
    put(piv, new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.45), mask), 0, 0, -0.22);
    ribbons.push(piv);
  }
  // Arms, each with a sword.
  const arms: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    const piv = put(body, new THREE.Group(), sx * 0.3, 0.86, 0);
    put(piv, inked(new THREE.CylinderGeometry(0.07, 0.065, 0.36, 8), suit), 0, -0.18, 0);
    put(piv, inked(sph(0.08), fur), 0, -0.38, 0);
    const k = put(piv, katana(), 0, -0.38, 0.02, Math.PI / 2 + 0.25, 0, 0);
    k.userData.hand = true;
    arms.push(piv);
  }
  const tail: THREE.Object3D[] = [];
  let parent: THREE.Object3D = put(body, new THREE.Group(), 0, 0.5, -0.25);
  for (let i = 0; i < 5; i++) {
    const seg = put(parent, new THREE.Group(), 0, 0, 0, -0.5, 0, 0);
    put(seg, inked(new THREE.CylinderGeometry(0.055 - i * 0.005, 0.06 - i * 0.005, 0.2, 8), i === 4 ? belly : fur), 0, 0.1, 0);
    tail.push(seg);
    parent = put(seg, new THREE.Group(), 0, 0.19, 0);
  }
  // The white flash of a sword slash.
  const swoosh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.7, 24, 1, -Math.PI * 0.4, Math.PI * 0.8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  swoosh.rotation.x = -Math.PI / 2;
  swoosh.rotation.z = -Math.PI / 2;
  swoosh.position.y = 0.8;
  swoosh.visible = false;
  root.add(swoosh);
  return { root, body, head, legs, arms, tail, ribbons, swoosh };
}

/** A guard: a person in a straw hat and uniform, carrying a long spear. The boss is a big samurai shogun. */
function buildGuard(color: number, big = false): { g: THREE.Group; body: THREE.Group; head: THREE.Object3D; arm: THREE.Object3D; legs: THREE.Object3D[] } {
  const g = new THREE.Group();
  const body = put(g, new THREE.Group(), 0, 0, 0);
  const cloth = toon(color), dark = toon(new THREE.Color(color).multiplyScalar(0.55).getHex()), skin = toon(0xf0c89a), metal = toon(0x8a8a9a);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.15, 0.15]) {
    const piv = put(body, new THREE.Group(), x, 0.72, 0);
    put(piv, inked(new THREE.BoxGeometry(0.2, 0.62, 0.22), dark), 0, -0.31, 0);
    put(piv, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.3), toon(0x2a1a1a)), 0, -0.66, 0.04);
    legs.push(piv);
  }
  put(body, inked(new THREE.BoxGeometry(0.56, 0.62, 0.34), big ? metal : cloth), 0, 1.02, 0);
  put(body, new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.36), toon(0x2a1a1a)), 0, 0.76, 0);
  put(body, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.05), big ? toon(0xd83a3a) : dark), 0, 1.05, 0.17);
  const head = put(body, new THREE.Group(), 0, 1.55, 0);
  put(head, inked(sph(0.24), skin), 0, 0, 0);
  for (const sx of [-1, 1]) {
    put(head, new THREE.Mesh(sph(0.04), glow(0x1a1a1a)), sx * 0.09, 0.02, 0.22);
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.02), glow(0x3a2a1a)), sx * 0.09, 0.1, 0.22, 0, 0, sx * (big ? 0.4 : -0.1));
  }
  put(head, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), glow(0x8a3a3a)), 0, -0.1, 0.23);
  if (big) {
    // Samurai helmet with horns, and a big mustache.
    put(head, inked(new THREE.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal), 0, 0.04, 0);
    for (const sx of [-1, 1]) put(head, inked(new THREE.ConeGeometry(0.05, 0.4, 6), toon(0xd8a82a)), sx * 0.16, 0.38, 0.12, 0.2, 0, -sx * 0.5);
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.04), glow(0x2a1a1a)), 0, -0.05, 0.24);
    for (const sx of [-1, 1]) put(body, inked(new THREE.BoxGeometry(0.26, 0.12, 0.4), toon(0xd83a3a)), sx * 0.38, 1.32, 0, 0, 0, -sx * 0.4);
  } else {
    // Straw hat.
    put(head, inked(new THREE.ConeGeometry(0.5, 0.22, 16), toon(0xd8b86a)), 0, 0.2, 0);
  }
  const arm = put(body, new THREE.Group(), 0.34, 1.28, 0);
  put(arm, inked(new THREE.BoxGeometry(0.14, 0.5, 0.14), cloth), 0, -0.22, 0);
  put(arm, new THREE.Mesh(sph(0.08), skin), 0, -0.5, 0.02);
  if (big) {
    put(arm, inked(new THREE.BoxGeometry(0.05, 1.3, 0.12), toon(0xe8eef8)), 0, -0.5, 0.6, Math.PI / 2, 0, 0);
    put(arm, new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 0.06), toon(0x2a1a2a)), 0, -0.5, 0.0, Math.PI / 2, 0, 0);
  } else {
    put(arm, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 6), toon(0x6a4a2a)), 0, -0.5, 0.05);
    put(arm, inked(new THREE.ConeGeometry(0.07, 0.25, 4), metal), 0, 0.6, 0.05);
  }
  const arm2 = put(body, new THREE.Group(), -0.34, 1.28, 0);
  put(arm2, inked(new THREE.BoxGeometry(0.14, 0.5, 0.14), cloth), 0, -0.22, 0);
  put(arm2, new THREE.Mesh(sph(0.08), skin), 0, -0.5, 0.02);
  if (big) g.scale.setScalar(2.2);
  return { g, body, head, arm, legs };
}

// --- The game -------------------------------------------------------------------------------

export class NinjaCat {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);
  private moon = new THREE.DirectionalLight(0xc8d8ff, 1.4);
  private hemi = new THREE.HemisphereLight(0x8a9aff, 0x2a2a3a, 1.1);
  private skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } };
  private world = new THREE.Group();
  private moonDisc: THREE.Mesh;
  private snow?: THREE.Points;
  private cat: CatRig;
  private shadow: THREE.Mesh;

  private levelIndex = 0;
  private level: Level = LEVELS[0];
  private solids: Solid[] = [];
  private dogs: Dog[] = [];
  private stars: Star[] = [];
  private picks: Pick[] = [];
  private bits: Bit[] = [];
  private hints: Hint[] = [];
  private checks: Check[] = [];
  private scroll?: { m: THREE.Group; x: number; y: number; z: number };
  private boss?: Boss;

  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private facing = Math.PI;
  private onGround = false;
  private ground?: Solid;
  private jumps = 0;
  private coyote = 0;
  private jumpBuf = 0;
  private wallT = 0;
  private wallN: [number, number] = [0, 0];
  private lockT = 0;
  private dashT = 0;
  private canDash = true;
  private dashDir: [number, number] = [0, -1];
  private hurtT = 0;
  private hearts = MAX_HEARTS;
  private flipT = 0;
  private throwT = 0;
  private slashT = 0;
  private slashCd = 0;
  private slashSide = 0;
  private walk = 0;
  private sneaking = false;
  private respawn = new THREE.Vector3();
  private fish = 0;
  private bellsGot: boolean[] = [false, false, false];
  private seen = false;
  private finished = false;

  private yaw = 0;
  private pitch = START_PITCH;
  private camDist = 8.5;
  private camY = 0;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private state: "menu" | "play" | "pause" = "menu";
  private now = 0;
  private last = performance.now();
  private save: Save;
  private audio?: AudioContext;
  private ui: Record<string, HTMLDivElement> = {};
  private toastT = 0;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(500, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 top, hor; varying vec3 vP; void main(){ gl_FragColor = vec4(mix(hor, top, smoothstep(-0.1, 0.5, vP.y)), 1.0); }",
      }),
    );
    sky.renderOrder = -10;
    this.scene.add(sky);
    // Twinkly stars in the sky.
    const sp: number[] = [];
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * Math.PI * 2, b = rand(0.08, 1.4);
      sp.push(Math.cos(a) * Math.cos(b) * 450, Math.sin(b) * 450, Math.sin(a) * Math.cos(b) * 450);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
    this.moonDisc = new THREE.Mesh(new THREE.CircleGeometry(28, 32), new THREE.MeshBasicMaterial({ color: 0xfff2c8, fog: false }));
    this.scene.add(this.moonDisc);
    this.scene.fog = new THREE.Fog(0x1a2050, 45, 160);

    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    Object.assign(this.moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120 });
    this.moon.shadow.bias = -0.0005;
    this.moon.shadow.normalBias = 0.05;
    this.scene.add(this.moon, this.moon.target, this.hemi, this.world);

    this.save = this.loadSave();
    this.cat = buildCat(SKINS[this.save.skin] ?? SKINS[0]);
    this.scene.add(this.cat.root);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), glow(0x000000, 0.35));
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);

    this.buildHud();
    this.bindInput();
    this.loadLevel(0);
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- Saving ---------------------------------------------------------------------------------

  private loadSave(): Save {
    const n = LEVELS.length;
    const fresh: Save = { done: Array(n).fill(false), bells: LEVELS.map(() => [false, false, false]), ninja: Array(n).fill(false), bestFish: Array(n).fill(0), skin: 0 };
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (s && Array.isArray(s.done)) {
        // Saves from when there were fewer levels: the boss is always the last level.
        const old = s.done.length;
        if (old < n) for (const key of ["done", "bells", "ninja", "bestFish"]) { const a = s[key]; a[n - 1] = a[old - 1]; a[old - 1] = key === "bells" ? [false, false, false] : key === "bestFish" ? 0 : false; }
        const out: Save = { ...fresh, ...s };
        for (let i = 0; i < n; i++) {
          out.done[i] ??= false; out.ninja[i] ??= false; out.bestFish[i] ??= 0; out.bells[i] ??= [false, false, false];
        }
        return out;
      }
    } catch { /* a broken save starts fresh */ }
    return fresh;
  }
  private store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* no saving here */ } }
  private totalBells() { return this.save.bells.reduce((a, b) => a + b.filter(Boolean).length, 0); }
  private unlocked(i: number) { return i === 0 || this.save.done[i - 1]; }

  // --- Building a level -------------------------------------------------------------------------

  private clearLevel() {
    this.world.clear();
    this.solids = []; this.dogs = []; this.picks = []; this.hints = []; this.checks = [];
    for (const s of this.stars) this.scene.remove(s.m);
    for (const b of this.bits) this.scene.remove(b.m);
    this.stars = []; this.bits = [];
    this.scroll = undefined;
    if (this.boss) { this.scene.remove(this.boss.target); if (this.boss.ring) this.scene.remove(this.boss.ring.mesh); }
    this.boss = undefined;
    if (this.snow) { this.scene.remove(this.snow); this.snow = undefined; }
  }

  private loadLevel(i: number) {
    this.clearLevel();
    this.levelIndex = i;
    this.level = LEVELS[i];
    const th = this.level.theme;
    this.skyU.top.value.setHex(th.sky);
    this.skyU.hor.value.setHex(th.horizon);
    (this.scene.fog as THREE.Fog).color.setHex(th.fog);
    (this.moonDisc.material as THREE.MeshBasicMaterial).color.setHex(th.moon);
    this.level.build(this.kit());
    if (th.snow || th.petals) {
      const p: number[] = [];
      for (let k = 0; k < 900; k++) p.push(rand(-40, 40), rand(-5, 30), rand(-40, 40));
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: th.petals ?? 0xffffff, size: th.petals ? 0.2 : 0.15 }));
      this.scene.add(this.snow);
    }
    this.hearts = MAX_HEARTS;
    this.fish = 0;
    this.bellsGot = [...this.save.bells[i]];
    for (const p of this.picks) if (p.kind === "bell" && this.bellsGot[p.index]) { p.taken = true; p.m.visible = false; }
    this.seen = false;
    this.finished = false;
    this.toPos(this.respawn);
    this.facing = Math.PI;
    this.yaw = 0;
    this.camY = this.pos.y;
    this.ui.bossBar.style.display = this.boss ? "block" : "none";
    this.updateHud();
  }

  private toPos(p: THREE.Vector3) {
    this.pos.copy(p);
    this.vel.set(0, 0, 0);
    this.onGround = false;
    this.ground = undefined;
    this.dashT = 0;
    this.lockT = 0;
  }

  private kit(): Kit {
    const th = this.level.theme;
    const addSolid = (x: number, y: number, z: number, w: number, h: number, d: number, mesh: THREE.Object3D): Solid => {
      const s: Solid = { x, y, z, hx: w / 2, hy: h / 2, hz: d / 2, mesh, dX: 0, dY: 0, dZ: 0 };
      this.solids.push(s);
      return s;
    };
    const block = (w: number, h: number, d: number, side: number, top: number) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(side));
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.22, d + 0.16), toon(top));
      lid.position.y = h / 2 - 0.08;
      lid.receiveShadow = lid.castShadow = true;
      g.add(lid);
      return g;
    };
    return {
      start: (x, top, z) => this.respawn.set(x, top, z),
      box: (x, top, z, w, d, h = 20, color) => {
        const g = put(this.world, block(w, h, d, color ?? th.side, th.top), x, top - h / 2, z);
        addSolid(x, top - h / 2, z, w, h, d, g);
      },
      wall: (x, top, z, w, d, h) => {
        const g = put(this.world, block(w, h, d, th.wall, th.top), x, top - h / 2, z);
        addSolid(x, top - h / 2, z, w, h, d, g);
      },
      mover: (x, top, z, w, d, dx, dy, dz, period) => {
        const g = put(this.world, block(w, 0.6, d, 0xb88a4a, 0xe8c87a), x, top - 0.3, z);
        const s = addSolid(x, top - 0.3, z, w, 0.6, d, g);
        s.move = { bx: x, by: top - 0.3, bz: z, dx, dy, dz, period };
      },
      crate: (x, top, z) => {
        const g = new THREE.Group();
        g.add(inked(new THREE.BoxGeometry(1.2, 1.2, 1.2), toon(0xa8743a), 1.03));
        for (const r of [0.78, -0.78]) put(g, new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.04), toon(0x6a4a2a)), 0, 0, 0.61, 0, 0, r);
        put(this.world, g, x, top + 0.6, z);
        addSolid(x, top + 0.6, z, 1.2, 1.2, 1.2, g).crate = true;
      },
      dog: (x, top, z, x2, z2) => this.addDog(x, top, z, x2, z2),
      fish: (a: V3, b: V3, n) => {
        for (let k = 0; k < n; k++) {
          const t = n === 1 ? 0 : k / (n - 1);
          const g = new THREE.Group();
          const body = put(g, new THREE.Mesh(sph(0.2), toon(0x6ac8ff, { emissive: 0x1a4a6a })), 0, 0, 0);
          body.scale.set(1.5, 1, 0.5);
          put(g, new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 4), toon(0x4aa8e8)), -0.36, 0, 0, 0, 0, Math.PI / 2);
          const p = new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), t);
          put(this.world, g, p.x, p.y, p.z);
          this.picks.push({ m: g, x: p.x, y: p.y, z: p.z, kind: "fish", index: 0, taken: false });
        }
      },
      bell: (x, y, z) => {
        // A shiny gold ball.
        const g = new THREE.Group();
        put(g, inked(new THREE.SphereGeometry(0.34, 20, 14), toon(0xffd23a, { emissive: 0x8a5a00 }), 1.05), 0, 0, 0);
        put(g, new THREE.Mesh(sph(0.09), glow(0xfff8d0)), -0.12, 0.14, 0.24);
        put(g, new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 28), toon(0xc88a1a)), 0, 0, 0, Math.PI / 2);
        put(g, new THREE.Mesh(sph(0.7), glow(0xffe08a, 0.15)), 0, 0, 0);
        put(this.world, g, x, y, z);
        this.picks.push({ m: g, x, y, z, kind: "bell", index: this.picks.filter((p) => p.kind === "bell").length, taken: false });
      },
      check: (x, top, z) => {
        const g = new THREE.Group();
        put(g, inked(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), toon(0x3a2a2a)), 0, 0.8, 0);
        put(g, inked(new THREE.CylinderGeometry(0.28, 0.24, 0.5, 10), toon(0xf0e0c0)), 0, 1.75, 0);
        const flame = put(g, new THREE.Mesh(sph(0.18), glow(0x6a6a7a)), 0, 1.75, 0);
        put(this.world, g, x, top, z);
        this.checks.push({ x, y: top, z, flame, on: false });
      },
      scroll: (x, top, z) => this.addScroll(x, top, z),
      hint: (x, top, z, text, r = 3) => this.hints.push({ x, y: top, z, r, text, shown: false }),
      lantern: (x, top, z) => {
        const g = new THREE.Group();
        put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), toon(0x2a1a1a)), 0, 0.65, 0);
        put(g, new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), glow(0xff8a3a)), 0, 1.5, 0).scale.set(1, 1.3, 1);
        put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10), toon(0x2a1a1a)), 0, 1.9, 0);
        put(this.world, g, x, top, z);
      },
      bamboo: (x, top, z, h) => {
        const g = new THREE.Group();
        const mat = toon(0x6aa84a);
        for (let y = 0; y < h; y += 1.5) {
          put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.45, 8), mat), 0, y + 0.72, 0);
          put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 8), toon(0x4a7a2a)), 0, y + 1.47, 0);
        }
        for (let k = 0; k < 3; k++) put(g, new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.2, 3), toon(0x8ad85a)), Math.cos(k * 2) * 0.4, h - k * 1.2, Math.sin(k * 2) * 0.4, 0.9, k * 2, 0);
        put(this.world, g, x, top, z);
      },
      boss: (x, top, z) => this.addBoss(x, top, z),
    };
  }

  private addDog(x: number, top: number, z: number, x2: number, z2: number) {
    const r = buildGuard([0x3a5a8a, 0x5a3a7a, 0x3a6a4a][this.dogs.length % 3]);
    put(this.world, r.g, x, top, z);
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xffe84a, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.CircleGeometry(1, 20, Math.PI / 2 - Math.PI / 4, Math.PI / 2), coneMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.y = 0.06;
    r.g.add(cone);
    const mark = textSprite("!", "#ff4a3a", 1);
    mark.position.set(0, 2.1, 0);
    mark.visible = false;
    r.g.add(mark);
    // Guards never leave the roof they stand on.
    const under = this.solids.find((s) => Math.abs(s.y + s.hy - top) < 0.01 && Math.abs(x - s.x) <= s.hx && Math.abs(z - s.z) <= s.hz);
    const box = under ? { x0: under.x - under.hx + 0.5, x1: under.x + under.hx - 0.5, z0: under.z - under.hz + 0.5, z1: under.z + under.hz - 0.5 } : { x0: x - 3, x1: x + 3, z0: z - 3, z1: z + 3 };
    this.dogs.push({ ...r, cone, coneMat, mark, x, y: top, z, ax: x, az: z, bx: x2, bz: z2, toB: true, facing: Math.atan2(x2 - x, z2 - z), state: "patrol", t: 0, box, walk: 0, seenT: 0 });
  }

  private addScroll(x: number, top: number, z: number) {
    const g = new THREE.Group();
    put(g, inked(new THREE.CylinderGeometry(0.6, 0.7, 0.5, 12), toon(0x8a8a9a)), 0, 0.25, 0);
    const sc = put(g, new THREE.Group(), 0, 1.4, 0);
    put(sc, inked(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 14), toon(0xfff0c8)), 0, 0, 0, 0, 0, Math.PI / 2);
    for (const sx of [-1, 1]) put(sc, new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8), toon(0xd8a82a)), sx * 0.55, 0, 0, 0, 0, Math.PI / 2);
    put(sc, new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.04, 6, 14), toon(0xd83a3a)), 0, 0, 0, 0, Math.PI / 2, 0);
    put(g, new THREE.Mesh(sph(1.0), glow(0xffe08a, 0.15)), 0, 1.4, 0);
    put(this.world, g, x, top, z);
    this.scroll = { m: g, x, y: top, z };
  }

  private addBoss(x: number, top: number, z: number) {
    const r = buildGuard(0x8a2a2a, true);
    put(this.world, r.g, x, top, z);
    const target = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.8, 28), glow(0xff3a3a, 0.6));
    target.rotation.x = -Math.PI / 2;
    target.visible = false;
    this.scene.add(target);
    this.boss = { g: r.g, body: r.body, head: r.head, legs: r.legs, x, y: top, z, vy: 0, facing: 0, hp: 10, state: "wait", t: 0, dx: 0, dz: 0, hurtT: 0, tx: 0, tz: 0, target };
  }

  // --- Interface ----------------------------------------------------------------------------------

  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, style);
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }

  private buildHud() {
    const font = "'Trebuchet MS', system-ui, sans-serif";
    this.ui.hud = this.div({ position: "fixed", left: "16px", top: "12px", color: "#fff", font: `900 24px ${font}`, textShadow: "0 3px 6px #000", pointerEvents: "none", lineHeight: "1.5" });
    this.ui.title = this.div({ position: "fixed", left: "0", right: "0", top: "12px", textAlign: "center", color: "#fff", font: `900 22px ${font}`, textShadow: "0 3px 6px #000", pointerEvents: "none" });
    this.ui.toast = this.div({ position: "fixed", left: "50%", bottom: "70px", transform: "translateX(-50%)", maxWidth: "720px", padding: "12px 20px", borderRadius: "16px", background: "rgba(10,10,30,0.75)", color: "#fff", font: `800 20px ${font}`, textAlign: "center", pointerEvents: "none", opacity: "0", transition: "opacity 0.3s" });
    this.ui.seen = this.div({ position: "fixed", right: "18px", top: "14px", color: "#fff", font: `900 22px ${font}`, textShadow: "0 3px 6px #000", pointerEvents: "none" });
    this.ui.help = this.div({ position: "fixed", left: "0", right: "0", bottom: "12px", textAlign: "center", color: "#fff", font: `700 15px ${font}`, textShadow: "0 2px 4px #000", pointerEvents: "none", opacity: "0.85" },
      document.body, "WASD move · Space jump (twice!) · Space on a wall = wall jump · Shift dash · J swords · K / click star · C sneak · Q E turn camera · Esc pause");
    this.ui.bossBar = this.div({ position: "fixed", left: "50%", top: "48px", transform: "translateX(-50%)", width: "min(460px,80vw)", textAlign: "center", color: "#fff", font: `900 18px ${font}`, textShadow: "0 2px 4px #000", display: "none", pointerEvents: "none" });
    if (this.isTouch()) this.buildTouch();
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "safe center", gap: "12px", background: "rgba(8,10,30,0.82)", color: "#fff", font: `800 20px ${font}`, textAlign: "center", overflowY: "auto", padding: "20px" });
  }

  /** Phones and tablets (a laptop with a touch screen still uses the mouse). */
  private isTouch() { return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches; }

  /** Phone controls: a plus pad on the left to move, a jumping cat button on the right, and a few action buttons. */
  private buildTouch() {
    this.ui.help.style.display = "none";
    // Keep words off the buttons: messages go up top, and the top line gets out of the corners.
    Object.assign(this.ui.toast.style, { bottom: "auto", top: "96px", maxWidth: "calc(100vw - 40px)", font: "800 16px 'Trebuchet MS', system-ui, sans-serif" });
    Object.assign(this.ui.title.style, { font: "900 16px 'Trebuchet MS', system-ui, sans-serif", padding: "0 120px", boxSizing: "border-box" });
    Object.assign(this.ui.hud.style, { font: "900 18px 'Trebuchet MS', system-ui, sans-serif" });
    Object.assign(this.ui.seen.style, { font: "900 16px 'Trebuchet MS', system-ui, sans-serif" });
    Object.assign(this.ui.bossBar.style, { width: "min(460px, calc(100vw - 200px))" });
    const pad = this.div({ position: "fixed", left: "18px", bottom: "18px", width: "216px", height: "216px", touchAction: "none", userSelect: "none", webkitUserSelect: "none" });
    const hold = (el: HTMLElement, code: string) => {
      const down = (e: PointerEvent) => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); if (!this.keys.has(code)) this.pressed.add(code); this.keys.add(code); el.style.background = "rgba(255,255,255,0.55)"; this.wakeAudio(); };
      const up = () => { this.keys.delete(code); el.style.background = el.dataset.bg ?? ""; };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
      el.addEventListener("lostpointercapture", up);
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    };
    const key = (parent: HTMLElement, label: string, code: string, style: Partial<CSSStyleDeclaration>) => {
      const bg = style.background ?? "rgba(255,255,255,0.25)";
      const b = this.div({ position: "absolute", display: "flex", alignItems: "center", justifyContent: "center", border: "3px solid rgba(255,255,255,0.8)", color: "#fff", font: "900 30px system-ui, sans-serif", textShadow: "0 2px 4px #000", touchAction: "none", userSelect: "none", webkitUserSelect: "none", ...style, background: bg }, parent, label);
      b.dataset.bg = bg;
      hold(b, code);
      return b;
    };
    // The plus: up moves forward, down moves back, left and right move sideways.
    const arm = { width: "72px", height: "72px", borderRadius: "14px" };
    key(pad, "▲", "KeyW", { ...arm, left: "72px", top: "0" });
    key(pad, "▼", "KeyS", { ...arm, left: "72px", top: "144px" });
    key(pad, "◀", "KeyA", { ...arm, left: "0", top: "72px" });
    key(pad, "▶", "KeyD", { ...arm, left: "144px", top: "72px" });
    this.div({ position: "absolute", left: "72px", top: "72px", width: "72px", height: "72px", background: "rgba(255,255,255,0.15)", pointerEvents: "none" }, pad);
    // The jump button with a jumping cat, and the action buttons around it.
    const right = this.div({ position: "fixed", right: "18px", bottom: "18px", width: "250px", height: "230px", touchAction: "none", userSelect: "none", webkitUserSelect: "none" });
    key(right, `<div style="text-align:center;line-height:1"><div style="font-size:46px">🐈</div><div style="font-size:15px">JUMP</div></div>`, "Space", { right: "0", bottom: "0", width: "118px", height: "118px", borderRadius: "50%", background: "rgba(80,200,120,0.45)" });
    key(right, "SWORDS", "KeyJ", { right: "132px", bottom: "6px", width: "78px", height: "78px", borderRadius: "50%", background: "rgba(230,80,80,0.45)", font: "900 15px system-ui" });
    key(right, "STAR", "KeyK", { right: "128px", bottom: "100px", width: "62px", height: "62px", borderRadius: "50%", font: "900 14px system-ui" });
    key(right, "DASH", "ShiftLeft", { right: "40px", bottom: "132px", width: "62px", height: "62px", borderRadius: "50%", font: "900 14px system-ui" });
    key(right, "SNEAK", "KeyC", { right: "190px", bottom: "164px", width: "56px", height: "56px", borderRadius: "50%", font: "900 12px system-ui" });
    const pauseB = this.div({ position: "fixed", right: "14px", top: "54px", width: "52px", height: "52px", borderRadius: "12px", background: "rgba(0,0,0,0.4)", border: "2px solid #fff", color: "#fff", font: "900 24px system-ui", display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none" }, document.body, "⏸");
    pauseB.addEventListener("pointerdown", (e) => { e.preventDefault(); if (this.state === "play") this.pause(); });
    // On a small screen the two sets of buttons would run into each other: shrink them to fit side by side.
    const fit = () => {
      const w = window.innerWidth, h = window.innerHeight;
      const scale = Math.min(1, (w - 30) / (216 + 250 + 30), (h - 130) / 230);
      pad.style.transformOrigin = "bottom left";
      right.style.transformOrigin = "bottom right";
      pad.style.transform = right.style.transform = `scale(${Math.max(0.55, scale)})`;
    };
    window.addEventListener("resize", fit);
    fit();
    // On a phone the camera stays where it starts (behind the cat, looking down a little):
    // a thumb sliding off the buttons used to spin it around.
    this.renderer.domElement.style.touchAction = "none";
  }

  private button(parent: HTMLElement, label: string, color: string, fn: () => void, off = false) {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, { padding: "12px 22px", borderRadius: "14px", border: "3px solid #fff", background: off ? "#4a4a5a" : color, color: "#fff", font: "900 20px 'Trebuchet MS', system-ui, sans-serif", cursor: off ? "default" : "pointer", opacity: off ? "0.6" : "1", minWidth: "260px" });
    b.onclick = () => { if (!off) { this.wakeAudio(); fn(); } };
    parent.appendChild(b);
    return b;
  }

  private menu(html: string, buttons: [string, string, () => void, boolean?][]) {
    this.state = "menu";
    if (document.pointerLockElement) document.exitPointerLock();
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.div({}, m, html);
    for (const [label, color, fn, off] of buttons) this.button(m, label, color, fn, off);
  }

  private resume() {
    this.ui.menu.style.display = "none";
    this.state = "play";
    this.last = performance.now();
  }

  private showTitle() {
    const bells = this.totalBells();
    this.menu(`<div style="font-size:min(12vw,70px)">🐱 Ninja Cat 🥷</div><div style="font-size:20px;max-width:640px">Sneak past the guards, wall jump up castles, slash with your two swords and throw ninja stars! Find the gold balls 🟡 and grab the secret scroll 📜 at the end of each level.</div><div>🟡 ${bells} / ${LEVELS.length * 3} gold balls</div>`, [
      ["▶ Play", "#2a8a4a", () => this.showLevels()],
      ["🎨 Cat colors", "#8a3ad8", () => this.showSkins()],
      ["⬅ All games", "#3a4a6a", () => { location.search = ""; }],
    ]);
  }

  private showLevels() {
    this.menu(`<div style="font-size:44px">🗺️ Pick a level</div><div style="font-size:16px;opacity:0.85">🥷 = no guard saw you · 🟡 = gold balls found</div>`, []);
    const grid = this.div({ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center", maxWidth: "1100px" }, this.ui.menu);
    LEVELS.forEach((lv, i) => {
      const b = this.save.bells[i].map((x) => (x ? "🟡" : "⚪")).join("");
      const open = this.unlocked(i);
      const extra = open ? `<div style="font-size:15px">${b} ${this.save.ninja[i] ? "🥷" : ""} ${this.save.done[i] ? "✅" : ""}</div>` : `<div style="font-size:15px">🔒</div>`;
      const btn = this.button(grid, `<div style="font-size:15px">${i + 1}. ${lv.emoji}</div><div>${lv.name}</div>${extra}`, i === LEVELS.length - 1 ? "#a82a3a" : "#2a6ad8", () => this.startLevel(i), !open);
      Object.assign(btn.style, { minWidth: "0", width: "190px", padding: "8px", font: "900 17px 'Trebuchet MS', system-ui, sans-serif" });
    });
    this.button(this.ui.menu, "⬅ Back", "#3a4a6a", () => this.showTitle());
  }

  private showSkins() {
    const bells = this.totalBells();
    this.menu(`<div style="font-size:44px">🎨 Cat colors</div><div>Find gold balls to unlock more! You have 🟡 ${bells}</div>`, [
      ...SKINS.map((s, i): [string, string, () => void, boolean] => [
        `${s.emoji} ${s.name}${i === this.save.skin ? " ✔" : bells < s.need ? ` · 🔒 ${s.need} 🟡` : ""}`, "#a8742a",
        () => { this.save.skin = i; this.store(); this.setSkin(); this.showSkins(); }, bells < s.need,
      ]),
      ["⬅ Back", "#3a4a6a", () => this.showTitle()],
    ]);
  }

  private setSkin() {
    this.scene.remove(this.cat.root);
    this.cat = buildCat(SKINS[this.save.skin] ?? SKINS[0]);
    this.scene.add(this.cat.root);
  }

  private startLevel(i: number) {
    this.loadLevel(i);
    this.resume();
    this.toast(`${this.level.emoji} ${this.level.name}`, 2.5);
  }

  private pause() {
    this.menu(`<div style="font-size:48px">⏸️ Paused</div><div>${this.level.emoji} ${this.level.name}</div>`, [
      ["▶ Keep playing", "#2a8a4a", () => this.resume()],
      ["🔁 Restart level", "#a8742a", () => this.startLevel(this.levelIndex)],
      ["🗺️ Pick a level", "#2a6ad8", () => this.showLevels()],
    ]);
    this.state = "pause";
  }

  private toast(text: string, secs = 3) {
    this.ui.toast.textContent = text;
    this.ui.toast.style.opacity = "1";
    this.toastT = secs;
  }

  private updateHud() {
    let h = "";
    for (let i = 0; i < MAX_HEARTS; i++) h += i < this.hearts ? "❤️" : "🖤";
    this.ui.hud.innerHTML = `${h}<br>🐟 ${this.fish}<br>${this.bellsGot.map((b) => (b ? "🟡" : "⚪")).join("")}`;
    this.ui.title.textContent = `${this.level.emoji} ${this.level.name}`;
    this.ui.seen.textContent = this.seen ? "👁️ Spotted!" : this.sneaking ? "🥷 Sneaking..." : "🥷 Unseen";
    if (this.boss) {
      const b = this.boss;
      this.ui.bossBar.innerHTML = `🏯 Shogun Stomp<div style="height:16px;border:3px solid #fff;border-radius:10px;background:#2a1a1a;margin-top:4px;overflow:hidden"><div style="height:100%;width:${(b.hp / 10) * 100}%;background:#e83a3a"></div></div>`;
    }
  }

  // --- Input and sound --------------------------------------------------------------------------

  private bindInput() {
    window.addEventListener("keydown", (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (e.code === "Escape" && this.state === "play") this.pause();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    const canvas = this.renderer.domElement;
    canvas.addEventListener("click", () => {
      this.wakeAudio();
      if (this.state === "play" && document.pointerLockElement !== canvas && !this.isTouch()) canvas.requestPointerLock?.();
    });
    canvas.addEventListener("mousedown", (e) => { if (e.button === 0 && document.pointerLockElement === canvas) this.pressed.add("Throw"); });
    document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement && this.state === "play") this.pause(); });
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
    });
  }

  private wakeAudio() {
    try { this.audio ??= new AudioContext(); void this.audio.resume(); } catch { /* no sound */ }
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
    o.stop(t + dur + 0.02);
  }
  private jingle(notes: number[], step = 0.1) { notes.forEach((f, i) => setTimeout(() => this.beep(f, f, 0.18, "triangle", 0.05), i * step * 1000)); }

  // --- Main loop -----------------------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    if (this.state === "play") {
      this.now += dt;
      this.update(dt);
    } else {
      this.now += dt;
      this.updateCamera(dt);
    }
    this.pressed.clear();
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    this.updateSolids(dt);
    this.updatePlayer(dt);
    this.updateDogs(dt);
    this.updateBoss(dt);
    this.updateStars(dt);
    this.updatePicks(dt);
    this.updateBits(dt);
    this.updateCamera(dt);
    this.animateCat(dt);
    this.updateHud();
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.ui.toast.style.opacity = "0";
    this.moon.position.copy(this.pos).add(new THREE.Vector3(-25, 50, 20));
    this.moon.target.position.copy(this.pos);
    if (this.snow) {
      this.snow.position.set(this.pos.x, 0, this.pos.z);
      this.snow.rotation.y = this.now * 0.05;
      this.snow.position.y = -((this.now * 1.5) % 10);
    }
  }

  private updateSolids(dt: number) {
    for (const s of this.solids) {
      if (!s.move) continue;
      const m = s.move;
      const k = (1 - Math.cos((this.now / m.period) * Math.PI * 2)) / 2;
      const nx = m.bx + m.dx * k, ny = m.by + m.dy * k, nz = m.bz + m.dz * k;
      s.dX = nx - s.x; s.dY = ny - s.y; s.dZ = nz - s.z;
      s.x = nx; s.y = ny; s.z = nz;
      s.mesh.position.set(nx, ny, nz);
    }
    void dt;
  }

  private moveInput(): [number, number] {
    const k = this.keys;
    let f = 0, r = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) f++;
    if (k.has("KeyS") || k.has("ArrowDown")) f--;
    if (k.has("KeyD") || k.has("ArrowRight")) r++;
    if (k.has("KeyA") || k.has("ArrowLeft")) r--;
    if (!f && !r) return [0, 0];
    const l = Math.hypot(f, r);
    f /= l; r /= l;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    return [fx * f - fz * r, fz * f + fx * r];
  }

  private updatePlayer(dt: number) {
    const k = this.keys, P = this.pressed;
    // Ride a moving platform.
    if (this.onGround && this.ground?.move) { this.pos.x += this.ground.dX; this.pos.y += this.ground.dY; this.pos.z += this.ground.dZ; }
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.lockT = Math.max(0, this.lockT - dt);
    this.wallT = Math.max(0, this.wallT - dt);
    this.throwT = Math.max(0, this.throwT - dt);
    this.coyote = this.onGround ? 0.1 : Math.max(0, this.coyote - dt);
    if (P.has("Space")) this.jumpBuf = 0.13; else this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.sneaking = (k.has("KeyC") || k.has("ShiftRight")) && this.onGround;

    const [ix, iz] = this.moveInput();
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vel.x = this.dashDir[0] * DASH;
      this.vel.z = this.dashDir[1] * DASH;
      this.vel.y = 0;
      if (Math.random() < 0.6) this.puff(this.pos.x, this.pos.y + 0.5, this.pos.z, 0xffffff, 1, 1);
    } else {
      const speed = this.sneaking ? SNEAK : RUN;
      const accel = this.onGround ? 60 : this.lockT > 0 ? 4 : 26;
      const tx = ix * speed, tz = iz * speed;
      const ax = tx - this.vel.x, az = tz - this.vel.z;
      const al = Math.hypot(ax, az), step = accel * dt;
      if (al <= step) { this.vel.x = tx; this.vel.z = tz; } else { this.vel.x += (ax / al) * step; this.vel.z += (az / al) * step; }
      if (ix || iz) this.facing = Math.atan2(ix, iz);
      this.vel.y -= GRAVITY * dt;
      // Sliding down a wall is slow.
      const into = ix * this.wallN[0] + iz * this.wallN[1];
      if (this.wallT > 0 && this.vel.y < -3 && into < -0.2) { this.vel.y = -3; if (Math.random() < 0.3) this.puff(this.pos.x - this.wallN[0] * R, this.pos.y + 0.6, this.pos.z - this.wallN[1] * R, 0xd8d8e8, 1, 0.5); }
      if (this.jumpBuf > 0) this.tryJump();
      // Let go of jump early for a little hop.
      if (!k.has("Space") && this.vel.y > 5 && this.jumps === 1) this.vel.y -= GRAVITY * dt * 1.2;
    }
    if (P.has("ShiftLeft") && this.canDash && this.dashT <= 0) {
      this.dashT = 0.2;
      this.canDash = this.onGround;
      const f = ix || iz ? [ix, iz] : [Math.sin(this.facing), Math.cos(this.facing)];
      this.dashDir = [f[0], f[1]];
      this.facing = Math.atan2(f[0], f[1]);
      this.beep(500, 900, 0.12, "sine", 0.04);
    }
    if (P.has("KeyJ") && this.slashCd <= 0) this.slash();
    if ((P.has("KeyK") || P.has("KeyF") || P.has("Throw")) && this.throwT <= 0) this.throwStar();
    this.slashCd = Math.max(0, this.slashCd - dt);

    // Move sideways, then up and down.
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pushOut();
    const prevY = this.pos.y;
    this.pos.y += this.vel.y * dt;
    this.landOrBonk(prevY);

    // Checkpoints, hints, falling.
    for (const c of this.checks) {
      if (!c.on && Math.hypot(c.x - this.pos.x, c.z - this.pos.z) < 1.6 && Math.abs(c.y - this.pos.y) < 2) {
        for (const o of this.checks) { o.on = false; o.flame.material = glow(0x6a6a7a); }
        c.on = true;
        c.flame.material = glow(0xff9a3a);
        this.respawn.set(c.x, c.y, c.z + 0.8);
        this.hearts = MAX_HEARTS;
        this.toast("🏮 Checkpoint! Hearts filled up.", 2);
        this.jingle([660, 880, 1100], 0.08);
      }
    }
    for (const h of this.hints) if (!h.shown && Math.hypot(h.x - this.pos.x, h.z - this.pos.z) < h.r && Math.abs(h.y - this.pos.y) < 2.5) { h.shown = true; this.toast(h.text, 6); }
    if (this.pos.y < this.level.killY) this.fall();
  }

  private tryJump() {
    if (this.onGround || this.coyote > 0) {
      this.vel.y = JUMP; this.jumps = 1; this.onGround = false; this.coyote = 0;
      this.beep(400, 700, 0.1, "sine", 0.04);
    } else if (this.wallT > 0) {
      this.vel.y = WALL_JUMP;
      this.vel.x = this.wallN[0] * WALL_PUSH;
      this.vel.z = this.wallN[1] * WALL_PUSH;
      this.facing = Math.atan2(this.wallN[0], this.wallN[1]);
      this.jumps = 1; this.wallT = 0; this.lockT = 0.18; this.canDash = true;
      this.puff(this.pos.x, this.pos.y + 0.5, this.pos.z, 0xffffff, 6, 2);
      this.beep(600, 1000, 0.1, "sine", 0.04);
    } else if (this.jumps < 2) {
      this.vel.y = DOUBLE_JUMP; this.jumps = 2; this.flipT = 0.4;
      this.puff(this.pos.x, this.pos.y, this.pos.z, 0xffffff, 5, 1.5);
      this.beep(600, 1100, 0.12, "sine", 0.04);
    } else return;
    this.jumpBuf = 0;
  }

  private overlapsY(s: Solid) { return this.pos.y < s.y + s.hy - 0.05 && this.pos.y + H > s.y - s.hy + 0.05; }

  private pushOut() {
    for (let pass = 0; pass < 2; pass++) {
      for (const s of this.solids) {
        if (!this.overlapsY(s)) continue;
        const cx = clamp(this.pos.x, s.x - s.hx, s.x + s.hx), cz = clamp(this.pos.z, s.z - s.hz, s.z + s.hz);
        const dx = this.pos.x - cx, dz = this.pos.z - cz, d = Math.hypot(dx, dz);
        if (d >= R) continue;
        let nx = 0, nz = 0, push = 0;
        if (d > 1e-5) { nx = dx / d; nz = dz / d; push = R - d; } else {
          // Inside the box: leave by the nearest side.
          const ox = s.hx + R - Math.abs(this.pos.x - s.x), oz = s.hz + R - Math.abs(this.pos.z - s.z);
          if (ox < oz) { nx = Math.sign(this.pos.x - s.x) || 1; push = ox; } else { nz = Math.sign(this.pos.z - s.z) || 1; push = oz; }
        }
        this.pos.x += nx * push;
        this.pos.z += nz * push;
        const vn = this.vel.x * nx + this.vel.z * nz;
        if (vn < 0) { this.vel.x -= nx * vn; this.vel.z -= nz * vn; }
        if (this.dashT > 0) this.dashT = 0;
        // A tall side you can kick off.
        if (!this.onGround && s.y + s.hy > this.pos.y + 0.3 && !s.crate && Math.abs(nx) + Math.abs(nz) > 0.9) {
          this.wallN = Math.abs(nx) > Math.abs(nz) ? [Math.sign(nx), 0] : [0, Math.sign(nz)];
          this.wallT = 0.15;
        }
      }
    }
  }

  private overTop(s: Solid, margin: number) {
    return Math.abs(this.pos.x - s.x) < s.hx + margin && Math.abs(this.pos.z - s.z) < s.hz + margin;
  }

  private landOrBonk(prevY: number) {
    const was = this.onGround;
    this.onGround = false;
    this.ground = undefined;
    for (const s of this.solids) {
      if (!this.overTop(s, R * 0.7)) continue;
      const top = s.y + s.hy, bottom = s.y - s.hy;
      if (this.vel.y <= 0 && prevY >= top - 0.06 - Math.max(0, -s.dY) && this.pos.y <= top) {
        this.pos.y = top;
        this.vel.y = 0;
        this.onGround = true;
        this.ground = s;
      } else if (this.vel.y > 0 && prevY + H <= bottom + 0.05 && this.pos.y + H > bottom) {
        this.pos.y = bottom - H;
        this.vel.y = 0;
      }
    }
    if (this.onGround) {
      this.jumps = 0;
      this.canDash = true;
      this.wallT = 0;
      if (!was) { this.puff(this.pos.x, this.pos.y + 0.05, this.pos.z, 0xd8d8e8, 4, 1.2); this.cat.body.scale.set(1.2, 0.8, 1.2); }
    }
  }

  private fall() {
    this.hearts--;
    this.beep(500, 120, 0.4, "sawtooth", 0.04);
    if (this.hearts <= 0) {
      this.hearts = MAX_HEARTS;
      this.toast("😿 Out of hearts! Back to the checkpoint.", 2.5);
    } else this.toast("🙀 Whoa! Careful!", 1.5);
    this.toPos(this.respawn);
    this.hurtT = 1.2;
    this.camY = this.pos.y;
  }

  private hurt(fx: number, fz: number) {
    if (this.hurtT > 0 || this.finished) return;
    this.hurtT = 1.3;
    this.hearts--;
    const dx = this.pos.x - fx, dz = this.pos.z - fz, d = Math.hypot(dx, dz) || 1;
    this.vel.set((dx / d) * 9, 8, (dz / d) * 9);
    this.onGround = false;
    this.lockT = 0.3;
    this.dashT = 0;
    this.beep(300, 100, 0.3, "square", 0.04);
    if (this.hearts <= 0) {
      this.hearts = MAX_HEARTS;
      this.toast("😿 Out of hearts! Back to the checkpoint.", 2.5);
      this.toPos(this.respawn);
      this.camY = this.pos.y;
      for (const d of this.dogs) if (d.state !== "ko") { d.state = "patrol"; d.mark.visible = false; }
    }
  }

  // --- Swords ------------------------------------------------------------------------------

  /** Swing one of the two swords. Press J again quickly to swing the other one. */
  private slash() {
    this.slashCd = 0.2;
    this.slashT = 0.25;
    this.slashSide = 1 - this.slashSide;
    this.beep(1400, 500, 0.12, "sawtooth", 0.025);
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    const inFront = (x: number, z: number, reach: number) => {
      const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
      return d < reach && (d < 0.6 || (dx * fx + dz * fz) / d > 0.3);
    };
    for (const d of this.dogs) {
      if (d.state === "ko" || Math.abs(d.y - this.pos.y) > 1.6 || !inFront(d.x, d.z, 2.3)) continue;
      this.hitDog(d, "sword");
      this.puff(d.x, d.y + 1.1, d.z, 0xffffff, 6, 2.5);
    }
    const b = this.boss;
    if (b && b.state !== "dead" && this.pos.y < b.y + 4 && inFront(b.x, b.z, 3.4)) this.hitBoss(1, "sword");
    // Swords break crates too.
    for (const s of [...this.solids]) {
      if (!s.crate || Math.abs(s.y - this.pos.y - 0.6) > 1 || !inFront(s.x, s.z, 1.9)) continue;
      this.world.remove(s.mesh);
      this.solids.splice(this.solids.indexOf(s), 1);
      this.puff(s.x, s.y, s.z, 0xa8743a, 14, 3);
      this.dropFish(s.x, s.y, s.z);
      this.beep(200, 80, 0.2, "square", 0.04);
    }
  }

  // --- Ninja stars ------------------------------------------------------------------------------

  private throwStar() {
    this.throwT = 0.28;
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    let tx = this.pos.x + fx * 10, ty = this.pos.y + 0.7, tz = this.pos.z + fz * 10;
    let best = 18;
    const aim = (x: number, y: number, z: number) => {
      const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < best && d > 0.1 && (dx * fx + dz * fz) / d > 0.6 && Math.abs(y - this.pos.y) < 4) { best = d; tx = x; ty = y; tz = z; }
    };
    for (const d of this.dogs) if (d.state !== "ko") aim(d.x, d.y + 1.1, d.z);
    if (this.boss && this.boss.state !== "dead") aim(this.boss.x, this.boss.y + 1.5, this.boss.z);
    const m = new THREE.Group();
    for (let i = 0; i < 4; i++) put(m, new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 4), toon(0xd8d8e8)), Math.cos((i * Math.PI) / 2) * 0.14, 0, Math.sin((i * Math.PI) / 2) * 0.14, 0, -(i * Math.PI) / 2, -Math.PI / 2);
    m.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), toon(0x4a4a5a)));
    const sx = this.pos.x + fx * 0.5, sy = this.pos.y + 0.7, sz = this.pos.z + fz * 0.5;
    m.position.set(sx, sy, sz);
    this.scene.add(m);
    const dx = tx - sx, dy = ty - sy, dz = tz - sz, d = Math.hypot(dx, dy, dz) || 1;
    this.stars.push({ m, x: sx, y: sy, z: sz, vx: (dx / d) * 24, vy: (dy / d) * 24, vz: (dz / d) * 24, life: 1.2, stuck: false });
    this.cat.root.userData.throw = 0.2;
    this.beep(900, 1400, 0.08, "sine", 0.03);
  }

  private updateStars(dt: number) {
    for (const s of [...this.stars]) {
      s.life -= dt;
      if (s.life <= 0) { this.scene.remove(s.m); this.stars.splice(this.stars.indexOf(s), 1); continue; }
      if (s.stuck) continue;
      s.m.rotation.y += dt * 25;
      for (let k = 0; k < 3; k++) {
        s.x += (s.vx * dt) / 3; s.y += (s.vy * dt) / 3; s.z += (s.vz * dt) / 3;
        if (this.starHits(s)) break;
      }
      s.m.position.set(s.x, s.y, s.z);
    }
  }

  private starHits(s: Star): boolean {
    for (const d of this.dogs) {
      if (d.state === "ko") continue;
      if (Math.hypot(d.x - s.x, d.z - s.z) < 0.8 && s.y > d.y && s.y < d.y + 1.9) {
        this.hitDog(d, "star");
        this.scene.remove(s.m); this.stars.splice(this.stars.indexOf(s), 1);
        return true;
      }
    }
    const b = this.boss;
    if (b && b.state !== "dead" && Math.hypot(b.x - s.x, b.z - s.z) < 1.8 && s.y > b.y && s.y < b.y + 4.2) {
      this.hitBoss(1, "star");
      this.scene.remove(s.m); this.stars.splice(this.stars.indexOf(s), 1);
      return true;
    }
    for (const o of this.solids) {
      if (Math.abs(s.x - o.x) < o.hx && Math.abs(s.y - o.y) < o.hy && Math.abs(s.z - o.z) < o.hz) {
        s.stuck = true; s.life = 0.8;
        this.beep(1500, 1200, 0.05, "square", 0.02);
        return true;
      }
    }
    return false;
  }

  // --- Guards -----------------------------------------------------------------------------------

  /** Later levels get harder: 0 up to level 10, 1 by level 70. Guards walk faster and see farther. */
  private get hard() { return clamp((this.levelIndex - 9) / 60, 0, 1); }
  /** Past level 70 the guards keep getting sharper eyes and quicker feet (up to level 170). */
  private get extraHard() { return clamp((this.levelIndex - 69) / 100, 0, 1); }
  private sightRange() { return (this.sneaking ? 3.2 : 7.5) * (1 + this.hard * 0.4 + this.extraHard * 0.25); }

  private canSee(d: Dog): boolean {
    if (this.hurtT > 0 && this.hearts === MAX_HEARTS && this.hurtT > 1.1) return false;
    const dx = this.pos.x - d.x, dz = this.pos.z - d.z, dist = Math.hypot(dx, dz);
    const range = this.sightRange();
    if (dist > range || this.pos.y - d.y > 2.4 || d.y - this.pos.y > 2) return false;
    if (Math.abs(angDiff(Math.atan2(dx, dz), d.facing)) > Math.PI / 4) return false;
    // Hiding behind crates and walls works.
    for (let i = 1; i < 6; i++) {
      const t = i / 6, x = d.x + dx * t, z = d.z + dz * t, y = d.y + 0.7 + (this.pos.y - d.y) * t;
      for (const s of this.solids) if (Math.abs(x - s.x) < s.hx && Math.abs(y - s.y) < s.hy && Math.abs(z - s.z) < s.hz) return false;
    }
    return true;
  }

  private dogMove(d: Dog, tx: number, tz: number, speed: number, dt: number) {
    const dx = tx - d.x, dz = tz - d.z, dist = Math.hypot(dx, dz);
    if (dist < 0.05) return dist;
    const turnTo = Math.atan2(dx, dz);
    d.facing += clamp(angDiff(turnTo, d.facing), -dt * 7, dt * 7);
    const step = Math.min(dist, speed * dt);
    d.x = clamp(d.x + (dx / dist) * step, d.box.x0, d.box.x1);
    d.z = clamp(d.z + (dz / dist) * step, d.box.z0, d.box.z1);
    d.walk += step * 3;
    return dist;
  }

  private updateDogs(dt: number) {
    for (const d of this.dogs) {
      if (d.state === "ko") {
        d.t += dt;
        d.g.rotation.z = Math.min(Math.PI / 2, d.t * 6);
        if (d.t > 1.5) d.g.visible = false;
        continue;
      }
      d.t -= dt;
      const sees = d.state !== "dizzy" && this.canSee(d);
      const toP = Math.hypot(this.pos.x - d.x, this.pos.z - d.z);
      switch (d.state) {
        case "patrol": {
          const tx = d.toB ? d.bx : d.ax, tz = d.toB ? d.bz : d.az;
          if (d.t > 0) { d.facing += dt * 0.8 * Math.sin(this.now * 2); break; } // sniffing around
          if (this.dogMove(d, tx, tz, 2.2 * (1 + this.hard * 0.6 + this.extraHard * 0.3), dt) < 0.1) { d.toB = !d.toB; d.t = 1.4; }
          if (sees) this.spotted(d);
          break;
        }
        case "alert":
          d.facing += clamp(angDiff(Math.atan2(this.pos.x - d.x, this.pos.z - d.z), d.facing), -dt * 8, dt * 8);
          if (d.t <= 0) { d.state = "chase"; d.t = 3; }
          break;
        case "chase":
          this.dogMove(d, this.pos.x, this.pos.z, 5.8 * (1 + this.hard * 0.35), dt);
          if (sees) d.t = 3;
          if (d.t <= 0 || toP > 14) { d.state = "search"; d.t = 2.5; this.setMark(d, "?"); }
          break;
        case "search":
          d.facing += dt * 2;
          if (sees) this.spotted(d);
          else if (d.t <= 0) { d.state = "patrol"; d.mark.visible = false; d.t = 0.5; }
          break;
        case "dizzy":
          d.g.rotation.y = d.facing + Math.sin(this.now * 10) * 0.2;
          if (d.t <= 0) { d.state = "chase"; d.t = 3; d.mark.visible = true; this.setMark(d, "!"); }
          break;
      }
      // Touching an awake guard hurts.
      if (d.state !== "dizzy" && toP < 0.9 && Math.abs(this.pos.y - d.y) < 1.0) {
        if (this.vel.y < -1 && this.pos.y > d.y + 0.4) this.hitDog(d, "stomp");
        else { this.hurt(d.x, d.z); if (d.state === "patrol") this.spotted(d); }
      } else if (d.state === "dizzy" && toP < 0.9 && this.vel.y < -1 && this.pos.y > d.y + 0.3) this.hitDog(d, "stomp");
      // Looks.
      d.g.position.set(d.x, d.y, d.z);
      if (d.state !== "dizzy") d.g.rotation.y = d.facing;
      const moving = d.state === "patrol" ? d.t <= 0 : d.state === "chase";
      d.legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(d.walk + (i ? Math.PI : 0)) * 0.6 : 0));
      d.arm.rotation.x = d.state === "chase" ? -0.6 + Math.sin(this.now * 12) * 0.3 : moving ? Math.sin(d.walk) * 0.3 : 0;
      d.head.rotation.x = d.state === "patrol" && d.t > 0 ? 0.4 + Math.sin(this.now * 8) * 0.1 : 0;
      const range = this.sightRange();
      d.cone.scale.setScalar(range);
      d.cone.visible = d.state !== "dizzy";
      d.coneMat.color.setHex(d.state === "patrol" ? 0xffe84a : d.state === "search" ? 0xffa83a : 0xff3a3a);
      d.mark.position.y = 2.1 + Math.abs(Math.sin(this.now * 6)) * 0.15;
    }
  }

  private setMark(d: Dog, text: string) {
    d.g.remove(d.mark);
    d.mark = textSprite(text, text === "?" ? "#ffd23a" : text === "💫" ? "#fff" : "#ff4a3a", 1);
    d.mark.position.set(0, 2.1, 0);
    d.g.add(d.mark);
  }

  private spotted(d: Dog) {
    d.state = "alert";
    d.t = 0.6;
    this.setMark(d, "!");
    if (!this.seen) this.toast("❗ A guard saw you! Run, or fight back with your swords!", 2.5);
    this.seen = true;
    this.beep(300, 200, 0.12, "square", 0.05);
    setTimeout(() => this.beep(300, 200, 0.12, "square", 0.05), 160);
  }

  private hitDog(d: Dog, how: "star" | "stomp" | "sword") {
    const sneak = d.state === "patrol" || d.state === "search";
    if (how === "stomp" || d.state === "dizzy" || sneak) {
      d.state = "ko"; d.t = 0; d.mark.visible = false; d.cone.visible = false;
      this.puff(d.x, d.y + 0.8, d.z, 0xffffff, 14, 3);
      for (let i = 0; i < 3; i++) this.dropFish(d.x, d.y + 1, d.z);
      this.jingle([880, 660, 990], 0.07);
      if (how === "stomp") { this.vel.y = 12; this.jumps = 1; this.canDash = true; }
      this.toast(sneak && how !== "stomp" ? "🥷 Sneak attack! The guard is out cold. 💤" : "💤 Bonk! The guard is out cold.", 2);
    } else {
      d.state = "dizzy"; d.t = 3.5;
      this.setMark(d, "💫");
      this.puff(d.x, d.y + 1, d.z, 0xffe84a, 8, 2);
      this.beep(700, 300, 0.2, "triangle", 0.05);
      this.toast("💫 The guard is dizzy! Hit them again or jump on their head!", 2);
    }
  }

  private dropFish(x: number, y: number, z: number) {
    const g = new THREE.Group();
    put(g, new THREE.Mesh(sph(0.2), toon(0x6ac8ff, { emissive: 0x1a4a6a })), 0, 0, 0).scale.set(1.5, 1, 0.5);
    const px = x + rand(-1.2, 1.2), pz = z + rand(-1.2, 1.2);
    put(this.world, g, px, y, pz);
    this.picks.push({ m: g, x: px, y, z: pz, kind: "fish", index: 0, taken: false });
  }

  // --- Shogun Stomp -----------------------------------------------------------------------------------

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    b.t -= dt;
    b.hurtT = Math.max(0, b.hurtT - dt);
    const toP = Math.hypot(this.pos.x - b.x, this.pos.z - b.z);
    const face = (rate: number) => { b.facing += clamp(angDiff(Math.atan2(this.pos.x - b.x, this.pos.z - b.z), b.facing), -dt * rate, dt * rate); };
    const angry = b.hp <= 5;
    switch (b.state) {
      case "wait":
        face(3);
        if (toP < 12 || b.t < -2) { b.state = "growl"; b.t = 1.6; this.toast("🏯 Shogun Stomp: HA! No cat sneaks into MY castle!", 3); this.beep(90, 60, 0.8, "sawtooth", 0.06); }
        break;
      case "growl":
        face(5);
        b.body.position.x = Math.sin(this.now * 40) * 0.03;
        if (b.t <= 0) {
          b.body.position.x = 0;
          if (angry && Math.random() < 0.45) { b.state = "leap"; b.t = 1.1; b.vy = 14; b.tx = this.pos.x; b.tz = this.pos.z; b.target.visible = true; b.target.position.set(b.tx, 0.08, b.tz); }
          else { b.state = "charge"; b.t = 2.2; b.dx = Math.sin(b.facing); b.dz = Math.cos(b.facing); this.beep(150, 80, 0.4, "sawtooth", 0.05); }
        }
        break;
      case "charge": {
        const sp = angry ? 15 : 12;
        b.x += b.dx * sp * dt; b.z += b.dz * sp * dt;
        if (Math.random() < 0.5) this.puff(b.x, b.y + 0.3, b.z, 0xc8a87a, 1, 2);
        if (this.bossBlocked(b)) {
          b.x -= b.dx * sp * dt * 2; b.z -= b.dz * sp * dt * 2;
          b.state = "dizzy"; b.t = 3.5;
          this.puff(b.x + b.dx * 2, b.y + 1.5, b.z + b.dz * 2, 0xffffff, 16, 4);
          this.beep(120, 50, 0.5, "square", 0.06);
          this.toast("💫 BONK! He ran into the wall. Slash him with your swords (J) or jump on his head!", 3);
        } else if (b.t <= 0) { b.state = "tired"; b.t = 1.8; }
        break;
      }
      case "tired":
        face(1.5);
        if (b.t <= 0) { b.state = "growl"; b.t = angry ? 0.9 : 1.4; }
        break;
      case "leap": {
        const k = clamp(1 - b.t / 1.1, 0, 1);
        b.x += (b.tx - b.x) * Math.min(1, dt * 4);
        b.z += (b.tz - b.z) * Math.min(1, dt * 4);
        b.vy -= 28 * dt;
        b.y = Math.max(0, b.y + b.vy * dt);
        b.target.scale.setScalar(1.2 - k * 0.4);
        if (b.t <= 0 || (b.vy < 0 && b.y <= 0)) {
          b.y = 0; b.state = "slam"; b.t = 1.6; b.target.visible = false;
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), glow(0xffa83a, 0.8));
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(b.x, 0.12, b.z);
          this.scene.add(ring);
          b.ring = { mesh: ring, r: 1, x: b.x, z: b.z };
          this.puff(b.x, 0.3, b.z, 0xc8a87a, 20, 5);
          this.beep(80, 40, 0.6, "sawtooth", 0.07);
          this.toast("🌊 Shockwave! JUMP over it!", 1.5);
        }
        break;
      }
      case "slam":
        if (b.t <= 0) { b.state = "tired"; b.t = 1.5; }
        break;
      case "dizzy":
        b.g.rotation.z = Math.sin(this.now * 8) * 0.12;
        if (b.t <= 0) { b.g.rotation.z = 0; b.state = "growl"; b.t = 1; }
        break;
      case "hurt":
        if (b.t <= 0) { b.state = "dizzy"; b.t = 1.2; }
        break;
      case "dead":
        b.g.rotation.z = Math.min(Math.PI / 2, b.g.rotation.z + dt * 2);
        b.y = Math.max(-3, b.y - (b.t < -1 ? dt * 2 : 0));
        break;
    }
    if (b.ring) {
      b.ring.r += dt * 9;
      b.ring.mesh.scale.setScalar(b.ring.r);
      const pd = Math.hypot(this.pos.x - b.ring.x, this.pos.z - b.ring.z);
      if (Math.abs(pd - b.ring.r) < 0.6 && this.pos.y < 0.6) this.hurt(b.ring.x, b.ring.z);
      if (b.ring.r > 16) { this.scene.remove(b.ring.mesh); b.ring = undefined; }
    }
    // Touching him hurts, unless you land on his head while he's dizzy.
    if (b.state !== "dead" && toP < 1.9 && this.pos.y < b.y + 4.2) {
      if (this.vel.y < -1 && this.pos.y > b.y + 2.4 && (b.state === "dizzy" || b.state === "tired" || b.state === "slam")) {
        this.hitBoss(2, "stomp");
        this.vel.y = 14; this.jumps = 1; this.canDash = true;
      } else if (b.state !== "dizzy" && b.state !== "hurt") this.hurt(b.x, b.z);
      else {
        // Pushed out of his body.
        const dx = this.pos.x - b.x, dz = this.pos.z - b.z, d = Math.hypot(dx, dz) || 1;
        this.pos.x = b.x + (dx / d) * 1.9; this.pos.z = b.z + (dz / d) * 1.9;
      }
    }
    b.g.position.set(b.x, b.y, b.z);
    if (b.state !== "dead") b.g.rotation.y = b.facing;
    const run = b.state === "charge" ? 18 : b.state === "growl" || b.state === "tired" ? 4 : 0;
    b.legs.forEach((l, i) => (l.rotation.x = run ? Math.sin(this.now * run + (i ? Math.PI : 0)) * 0.7 : 0));
    b.head.rotation.x = b.state === "dizzy" ? 0.3 : b.state === "growl" ? -0.2 : 0;
    const flash = b.hurtT > 0 && Math.floor(this.now * 20) % 2 === 0;
    b.g.visible = !flash;
  }

  private bossBlocked(b: Boss) {
    const r = 1.4;
    for (const s of this.solids) {
      if (s.y + s.hy <= b.y + 0.3) continue;
      const cx = clamp(b.x, s.x - s.hx, s.x + s.hx), cz = clamp(b.z, s.z - s.hz, s.z + s.hz);
      if (Math.hypot(b.x - cx, b.z - cz) < r) return true;
    }
    return false;
  }

  private hitBoss(dmg: number, how: "star" | "stomp" | "sword") {
    const b = this.boss!;
    if (b.state === "dead" || b.hurtT > 0) return;
    if (how !== "stomp" && b.state !== "dizzy" && b.state !== "tired" && b.state !== "slam") {
      this.puff(b.x, b.y + 1.5, b.z, 0xc8c8d8, 4, 2);
      this.beep(1200, 900, 0.06, "square", 0.03);
      this.toast("🛡️ His armor blocks it! Hit him when he's dizzy or tired.", 1.8);
      return;
    }
    b.hp = Math.max(0, b.hp - dmg);
    b.hurtT = 0.5;
    this.puff(b.x, b.y + 2, b.z, 0xffe84a, 10, 3);
    this.beep(400, 150, 0.25, "square", 0.05);
    if (b.hp === 5) this.toast("🏯 Shogun Stomp: Now I'm REALLY mad! STOMP STOMP!", 3);
    if (b.hp <= 0) {
      b.state = "dead"; b.t = 0;
      if (b.ring) { this.scene.remove(b.ring.mesh); b.ring = undefined; }
      b.target.visible = false;
      this.jingle([523, 659, 784, 1047, 784, 1047], 0.13);
      this.toast("🎉 You beat Shogun Stomp! Grab the secret scroll!", 4);
      this.addScroll(0, 0, -10);
      this.ui.bossBar.style.display = "none";
    } else if (how === "stomp") { b.state = "hurt"; b.t = 0.4; }
  }

  // --- Pickups and goal --------------------------------------------------------------------------------

  private updatePicks(dt: number) {
    for (const p of this.picks) {
      if (p.taken) continue;
      p.m.rotation.y += dt * (p.kind === "bell" ? 2 : 3);
      p.m.position.y = p.y + Math.sin(this.now * 3 + p.x) * 0.12;
      const d = Math.hypot(this.pos.x - p.x, this.pos.z - p.z), dy = p.y - (this.pos.y + 0.55);
      if (d < (p.kind === "bell" ? 1.1 : 0.9) && Math.abs(dy) < 1.2) {
        p.taken = true;
        p.m.visible = false;
        if (p.kind === "fish") { this.fish++; this.beep(1100, 1600, 0.07, "sine", 0.03); }
        else {
          this.bellsGot[p.index] = true;
          this.jingle([1047, 1319, 1568, 2093], 0.09);
          this.puff(p.x, p.y, p.z, 0xffd23a, 16, 3);
          this.toast(`🟡 Gold ball! (${this.bellsGot.filter(Boolean).length} of 3)`, 2.5);
        }
      }
    }
    const s = this.scroll;
    if (s && !this.finished) {
      s.m.children[1].rotation.y += dt * 2;
      if (Math.hypot(this.pos.x - s.x, this.pos.z - s.z) < 1.4 && Math.abs(this.pos.y - s.y) < 2) this.finish();
    }
  }

  private finish() {
    this.finished = true;
    const i = this.levelIndex;
    const sv = this.save;
    const ninja = !this.seen;
    const firstTime = !sv.done[i];
    sv.done[i] = true;
    sv.bells[i] = sv.bells[i].map((b, k) => b || this.bellsGot[k]);
    if (ninja) sv.ninja[i] = true;
    sv.bestFish[i] = Math.max(sv.bestFish[i], this.fish);
    this.store();
    this.jingle([523, 659, 784, 1047, 1319], 0.12);
    const last = i === LEVELS.length - 1;
    setTimeout(() => {
      this.menu(`<div style="font-size:54px">📜 ${last ? "You saved the village!" : "Level clear!"}</div>
        <div>${this.level.emoji} ${this.level.name}</div>
        <div style="font-size:26px">${this.bellsGot.map((b) => (b ? "🟡" : "⚪")).join("")} &nbsp; 🐟 ${this.fish}</div>
        <div style="font-size:22px">${ninja ? "🥷 PERFECT NINJA! No guard saw you!" : "👁️ A guard saw you. Try again without being seen for the 🥷 badge!"}</div>
        ${last && firstTime ? `<div style="font-size:22px;max-width:600px">Shogun Stomp and his guards ran away! The cats of the village can nap in the sun again. 😺☀️</div>` : ""}`, [
        ...(last ? [] : ([["▶ Next level", "#2a8a4a", () => this.startLevel(i + 1)]] as [string, string, () => void][])),
        ["🔁 Play again", "#a8742a", () => this.startLevel(i)],
        ["🗺️ Pick a level", "#2a6ad8", () => this.showLevels()],
      ]);
    }, 900);
  }

  // --- Effects, camera, animation ------------------------------------------------------------------------

  private puff(x: number, y: number, z: number, color: number, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), glow(color));
      m.position.set(x, y, z);
      this.scene.add(m);
      this.bits.push({ m, vx: rand(-1, 1) * speed, vy: rand(0, 1.2) * speed, vz: rand(-1, 1) * speed, life: rand(0.3, 0.6) });
    }
  }

  private updateBits(dt: number) {
    for (const b of [...this.bits]) {
      b.life -= dt;
      if (b.life <= 0) { this.scene.remove(b.m); this.bits.splice(this.bits.indexOf(b), 1); continue; }
      b.vy -= 6 * dt;
      b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
      b.m.scale.setScalar(Math.min(1, b.life * 3));
    }
  }

  private updateCamera(dt: number) {
    const k = this.keys;
    if (this.isTouch()) {
      // Phones and tablets: always the starting view.
      this.yaw = 0;
      this.pitch = START_PITCH;
    } else {
      this.yaw -= this.mouseDX * 0.0028;
      this.pitch = clamp(this.pitch + this.mouseDY * 0.0022, -0.1, 1.1);
    }
    this.mouseDX = this.mouseDY = 0;
    if (k.has("KeyQ")) this.yaw += dt * 2.2;
    if (k.has("KeyE")) this.yaw -= dt * 2.2;
    this.camY += (this.pos.y - this.camY) * Math.min(1, dt * (this.onGround || this.pos.y < this.camY ? 6 : 2));
    // If a wall or roof gets between the camera and the cat, slide the camera in so the cat is always in view.
    const ox = this.pos.x, oy = this.camY + 1.1, oz = this.pos.z;
    const dx = Math.sin(this.yaw) * Math.cos(this.pitch), dy = Math.sin(this.pitch) + 0.1 / 8.5, dz = Math.cos(this.yaw) * Math.cos(this.pitch);
    let want = 8.5;
    for (const s of this.solids) {
      const hit = this.rayBox(ox, oy, oz, dx, dy, dz, s, 0.3);
      if (hit !== null && hit < want) want = hit;
    }
    want = Math.max(1.2, want - 0.3);
    // Move in fast, move back out smoothly.
    this.camDist = want < this.camDist ? want : this.camDist + (want - this.camDist) * Math.min(1, dt * 3);
    const dist = this.camDist;
    const cx = ox + dx * dist, cy = oy + dy * dist, cz = oz + dz * dist;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.pos.x, this.camY + 1.1, this.pos.z);
    this.moonDisc.position.set(cx - 180, cy + 160, cz - 300);
    this.moonDisc.lookAt(this.camera.position);
  }

  /** How far along the ray (from the cat towards the camera) it first hits the box, or null. */
  private rayBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, s: Solid, pad: number): number | null {
    let t0 = 0, t1 = Infinity;
    const axes: [number, number, number, number][] = [[ox, dx, s.x, s.hx + pad], [oy, dy, s.y, s.hy + pad], [oz, dz, s.z, s.hz + pad]];
    for (const [o, d, c, h] of axes) {
      if (Math.abs(d) < 1e-6) { if (o < c - h || o > c + h) return null; continue; }
      let a = (c - h - o) / d, b = (c + h - o) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) return null;
    }
    // Starting inside a box (like standing right against a wall) doesn't count.
    return t0 > 0 ? t0 : null;
  }

  private animateCat(dt: number) {
    const c = this.cat;
    c.root.position.copy(this.pos);
    const cur = c.root.rotation.y;
    let want = this.facing;
    if (this.wallT > 0 && this.vel.y < 0) want = Math.atan2(-this.wallN[0], -this.wallN[1]);
    c.root.rotation.y = cur + angDiff(want, cur) * Math.min(1, dt * 14);
    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && speed > 0.5) this.walk += dt * speed * 2.2;
    const sw = this.onGround ? Math.sin(this.walk) * Math.min(1, speed / 4) * 0.8 : 0.5;
    c.legs.forEach((l, i) => (l.rotation.x = (i ? sw : -sw) * (this.onGround ? 1 : 0.6)));
    this.slashT = Math.max(0, this.slashT - dt);
    c.arms.forEach((a, i) => {
      const side = i === 0 ? -1 : 1;
      if (this.slashT > 0 && this.slashSide === i) {
        const k = 1 - this.slashT / 0.25;
        a.rotation.set(-2.7 + k * 2.1, 0, side * (0.8 - k * 1.3));
      } else {
        a.rotation.set(-0.5 + (this.onGround ? -sw * 0.4 : -0.6), 0, side * 0.25);
      }
    });
    c.swoosh.visible = this.slashT > 0.08;
    if (c.swoosh.visible) { (c.swoosh.material as THREE.MeshBasicMaterial).opacity = this.slashT * 3; c.swoosh.rotation.z = -Math.PI / 2 + (this.slashSide ? 0.3 : -0.3); c.swoosh.rotation.y = this.slashSide ? 0.25 : -0.25; }
    // Sneak low, flip on a double jump, stretch out on a dash.
    const crouch = this.sneaking ? 0.7 : 1;
    c.body.scale.x += (1 - c.body.scale.x) * Math.min(1, dt * 10);
    c.body.scale.z += (1 - c.body.scale.z) * Math.min(1, dt * 10);
    c.body.scale.y += (crouch - c.body.scale.y) * Math.min(1, dt * 10);
    this.flipT = Math.max(0, this.flipT - dt);
    c.body.rotation.x = this.flipT > 0 ? (1 - this.flipT / 0.4) * Math.PI * 2 : this.dashT > 0 ? 0.5 : 0;
    c.body.position.y = this.flipT > 0 ? 0.5 * Math.sin((1 - this.flipT / 0.4) * Math.PI) : this.onGround ? Math.abs(Math.sin(this.walk)) * 0.06 : 0;
    c.tail.forEach((t, i) => { t.rotation.z = Math.sin(this.now * 3 - i * 0.6) * 0.18; t.rotation.x = -0.5 + (i ? 0.25 : 0) + (this.vel.y > 1 ? 0.2 : 0); });
    c.ribbons.forEach((r, i) => { r.rotation.x = 0.2 + Math.min(1.2, speed * 0.12) + Math.sin(this.now * 12 + i) * 0.15; r.rotation.y = (i ? 1 : -1) * 0.2; });
    c.head.rotation.x = this.sneaking ? -0.15 : 0;
    // Blink while hurt.
    c.root.visible = true;
    const blink = this.hurtT > 0 && Math.floor(this.now * 15) % 2 === 0;
    c.root.scale.setScalar(blink ? 1.12 : 1);
    // The shadow sits on whatever is below.
    let gy = -999;
    for (const s of this.solids) {
      const top = s.y + s.hy;
      if (top <= this.pos.y + 0.05 && top > gy && Math.abs(this.pos.x - s.x) < s.hx && Math.abs(this.pos.z - s.z) < s.hz) gy = top;
    }
    this.shadow.visible = gy > -999;
    this.shadow.position.set(this.pos.x, gy + 0.03, this.pos.z);
    const h = Math.max(0, this.pos.y - gy);
    this.shadow.scale.setScalar(clamp(1 - h * 0.06, 0.4, 1));
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
