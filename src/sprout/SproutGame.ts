// Sprout's Sky Garden: a 3D platformer. Hop across floating islands, collect seeds and
// Golden Acorns, and stomp Baron Bramble to bring the sunshine back.

import * as THREE from "three";
import { addTouchControls, TOUCH, type TouchControls } from "../core/touch";
import {
  buildAcorn, buildBaron, buildBee, buildBeetle, buildBush, buildCrate, buildCrystal, buildFlag, buildGoalFlower,
  buildMushroom, buildPortal, buildSeed, buildSprout, buildTree, glow, inked, SKINS, toon, type BaronRig, type SproutRig,
} from "./look";
import { HUB, LEVELS, type Kit, type Level, type V3 } from "./levels";

// --- Feel -----------------------------------------------------------------------------------
const GRAVITY = 32;
const JUMP = 12;
const DOUBLE_JUMP = 11;
const BOUNCE = 19;
const RUN = 8.5;
const DASH = 17;
const RADIUS = 0.38;
const HEIGHT = 1.2;
const MAX_HEARTS = 3;

const PUFF_GEO = new THREE.SphereGeometry(0.12, 6, 4);
/** A cartoon "POW!" bubble that pops up when a punch lands. */
const POW_TEX = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.translate(128, 128);
  g.fillStyle = "#ffe040";
  g.strokeStyle = "#2a2f3a";
  g.lineWidth = 10;
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const r = i % 2 ? 70 : 118, a = (i / 24) * Math.PI * 2;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.font = "bold 72px Trebuchet MS, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 12;
  g.strokeText("POW!", 0, 4);
  g.fillStyle = "#ff4a3a";
  g.fillText("POW!", 0, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

interface Solid {
  kind: "box" | "cyl";
  x: number;
  y: number; // top surface
  z: number;
  hx: number;
  hz: number;
  r: number;
  h: number;
  dx: number;
  dy: number;
  dz: number;
  mesh?: THREE.Object3D;
  bounce?: THREE.Object3D;
  mover?: { base: V3; d: V3; period: number };
  faller?: { home: V3; state: "idle" | "shake" | "fall" | "gone"; t: number; vy: number };
  crate?: boolean;
  gone?: boolean;
}

interface Enemy {
  kind: "beetle" | "bee";
  mesh: THREE.Group;
  a: V3;
  b: V3;
  t: number;
  x: number;
  y: number;
  z: number;
  alive: boolean;
  dead: number;
}

interface Spinner { x: number; y: number; z: number; len: number; speed: number; group: THREE.Group }
interface Pickup { mesh: THREE.Object3D; x: number; y: number; z: number; taken: boolean; index?: number }
interface Particle { mesh: THREE.Object3D; vx: number; vy: number; vz: number; life: number; max: number; grow?: number }

interface Save {
  acorns: Record<string, boolean[]>;
  best: Record<string, number>;
  done: Record<string, boolean>;
  won?: boolean;
  skin?: number;
  spot?: { level: string; x: number; y: number; z: number; seeds: number };
}

export class SproutGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
  private sun = new THREE.DirectionalLight(0xfff2d8, 1.7);
  private hemi = new THREE.HemisphereLight(0xd8ecff, 0x6a7a5a, 1.0);
  private skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } };
  private level: Level = HUB;
  private world = new THREE.Group();
  private hero: SproutRig;
  private shadow: THREE.Mesh;

  // Level contents.
  private solids: Solid[] = [];
  private enemies: Enemy[] = [];
  private spinners: Spinner[] = [];
  private seeds: Pickup[] = [];
  private acorns: Pickup[] = [];
  private spikes: Array<{ x: number; y: number; z: number; w: number; d: number }> = [];
  private flags: Array<{ x: number; y: number; z: number; cloth: THREE.Mesh; on: boolean }> = [];
  private goal?: { x: number; y: number; z: number; mesh: THREE.Group };
  private portals: Array<{ level: number; x: number; y: number; z: number; disc: THREE.Mesh }> = [];
  private bossInfo?: { x: number; y: number; z: number; r: number };
  private baron?: { rig: BaronRig; x: number; z: number; facing: number; hp: number; state: "sleep" | "walk" | "windup" | "charge" | "dizzy" | "hurt" | "dead"; t: number; dir: [number, number] };
  private lava?: THREE.Mesh;
  private lavaHue = 0.05;
  private particles: Particle[] = [];
  private acornCount = 0;

  // Sprout.
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private facing = Math.PI;
  private onGround = false;
  private ground?: Solid;
  private jumps = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private jumpCut = false;
  private canDash = true;
  private dashT = 0;
  private dashDir: [number, number] = [0, 1];
  private pounding = 0; // 0 = no, >0 = stalling in the air, <0 = slamming down
  private hurtT = 0;
  private hearts = MAX_HEARTS;
  private flip = 0;
  private squash = 0;
  private walkT = 0;
  private respawn = new THREE.Vector3();
  private seedsGot = 0;
  private healSeeds = 0;
  private punchT = 0;
  private punchCool = 0;
  private safe = new THREE.Vector3();
  /** Every piece of land you've stood on in this world (you only respawn on these). */
  private visited = new Set<Solid>();
  private finished = false;

  // Camera and input.
  private yaw = 0;
  private pitch = 0.42;
  private camY = 0;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private paused = true;
  private started = false;
  private now = 0;
  private last = performance.now();
  private save: Save;
  private audio?: AudioContext;
  private el: Record<string, HTMLDivElement> = {};
  private toastUntil = 0;

  constructor(host: HTMLElement) {
    // Phones and tablets: no smooth edges and smaller shadows, so it runs smoothly.
    this.renderer = new THREE.WebGLRenderer({ antialias: !TOUCH });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";

    // Sky dome and a sea of clouds far below.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(800, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 top, hor; varying vec3 vP; void main(){ float y = vP.y; vec3 c = mix(hor, top, smoothstep(-0.05, 0.6, y)); c = mix(c, vec3(1.0), smoothstep(0.0, -0.3, y) * 0.6); gl_FragColor = vec4(c, 1.0); }",
      }),
    );
    sky.renderOrder = -10;
    sky.name = "sky";
    this.scene.add(sky);
    this.scene.fog = new THREE.Fog(0xffffff, 70, 260);
    this.buildCloudSea();

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.world);

    this.save = this.loadSave();
    this.hero = buildSprout(SKINS[this.save.skin ?? 0] ?? SKINS[0]);
    this.scene.add(this.hero.root);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), glow(0x000000, 0.3));
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);

    this.buildHud();
    this.bindInput();
    this.touch = addTouchControls({
      stick: "wasd",
      buttons: [
        { label: "🌱<br>JUMP", code: "Space", color: "rgba(80,200,120,.55)" },
        { label: "PUNCH", code: "KeyF", color: "rgba(230,80,80,.5)" },
        { label: "DASH", code: "ShiftLeft", color: "rgba(60,140,230,.5)" },
        { label: "POUND", code: "KeyX" },
        { label: "⟲<br>TURN", code: "KeyQ" },
        { label: "⟳<br>TURN", code: "KeyE" },
      ],
      top: [{ label: "⏸ PAUSE", code: "Escape" }],
    });
    this.loadLevel(HUB);
    // Carry on from the last save.
    const spot = this.save.spot;
    const saved = spot && LEVELS.find((l) => l.id === spot.level);
    if (spot && (saved || spot.level === HUB.id)) {
      if (saved) this.loadLevel(saved);
      this.pos.set(spot.x, spot.y, spot.z);
      this.respawn.copy(this.pos);
      this.safe.copy(this.pos);
      this.camY = this.pos.y;
      this.seedsGot = spot.seeds;
    }
    window.addEventListener("resize", () => this.resize());
    // Save by itself when you leave the page or switch tabs, and every 10 seconds.
    window.addEventListener("pagehide", () => this.saveGame(true));
    window.addEventListener("beforeunload", () => this.saveGame(true));
    document.addEventListener("visibilitychange", () => document.hidden && this.saveGame(true));
    setInterval(() => !this.paused && this.saveGame(true), 10000);
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- Saving ---------------------------------------------------------------------------

  private loadSave(): Save {
    try {
      const s = JSON.parse(localStorage.getItem("sprout-save-v1") ?? "");
      if (s && s.acorns) return s;
    } catch {
      /* new game */
    }
    return { acorns: {}, best: {}, done: {} };
  }
  private writeSave() {
    localStorage.setItem("sprout-save-v1", JSON.stringify(this.save));
  }
  private totalAcorns() {
    return Object.values(this.save.acorns).reduce((n, a) => n + a.filter(Boolean).length, 0);
  }

  // --- Building a level -----------------------------------------------------------------

  private clearLevel() {
    this.scene.remove(this.world);
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.solids = [];
    this.enemies = [];
    this.spinners = [];
    this.seeds = [];
    this.acorns = [];
    this.spikes = [];
    this.flags = [];
    this.portals = [];
    this.goal = undefined;
    this.bossInfo = undefined;
    this.baron = undefined;
    this.lava = undefined;
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
    this.acornCount = 0;
  }

  private loadLevel(level: Level) {
    this.clearLevel();
    this.level = level;
    const th = level.theme;
    this.skyU.top.value.set(th.skyTop);
    this.skyU.hor.value.set(th.skyHor);
    (this.scene.fog as THREE.Fog).color.set(th.skyHor);
    const sea = this.scene.getObjectByName("cloudsea") as THREE.Mesh;
    sea.position.y = th.killY - 14;
    level.build(this.kit());
    if (th.lava !== undefined) {
      const lava = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), glow(th.lava));
      lava.rotation.x = -Math.PI / 2;
      lava.position.y = th.killY + 0.6;
      this.world.add(lava);
      this.lava = lava;
      this.lavaHue = new THREE.Color(th.lava).getHSL({ h: 0, s: 0, l: 0 }).h;
      sea.position.y = th.killY - 40;
    }
    this.pos.set(0, 0.01, level === HUB ? 12 : 3);
    this.vel.set(0, 0, 0);
    this.respawn.copy(this.pos);
    this.safe.copy(this.pos);
    this.visited = new Set();
    this.healSeeds = 0;
    this.facing = Math.PI;
    this.yaw = 0;
    this.camY = this.pos.y;
    this.hearts = MAX_HEARTS;
    this.seedsGot = 0;
    this.finished = false;
    this.el.done.style.display = "none";
    if (level === HUB) this.toast(`🏡 The Sky Garden! You have 🌰 ${this.totalAcorns()} Golden Acorns. Walk into a portal to visit a world.`, 5000);
    else this.toast(`${level.emoji} ${level.name}: ${level.blurb}`, 5000);
  }

  private addSolid(s: Partial<Solid> & { kind: "box" | "cyl"; x: number; y: number; z: number; h: number }): Solid {
    const solid: Solid = { hx: 0, hz: 0, r: 0, dx: 0, dy: 0, dz: 0, ...s };
    this.solids.push(solid);
    return solid;
  }

  /** The parts every level is built from. */
  private kit(): Kit {
    const th = this.level.theme;
    const W = this.world;
    const landBox = (w: number, h: number, d: number, top: number, side: number) => {
      const g = new THREE.Group();
      const body = inked(new THREE.BoxGeometry(w, h, d), toon(side), 1.0);
      body.position.y = -h / 2 - 0.25;
      const grass = inked(new THREE.BoxGeometry(w + 0.2, 0.5, d + 0.2), toon(top), 1.03);
      grass.position.y = -0.25;
      // A little drip of grass over the edge.
      const under = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.45, h * 0.9, 6), toon(side));
      under.position.y = -h - 0.25 - h * 0.4;
      under.rotation.x = Math.PI;
      g.add(body, grass, under);
      return g;
    };
    const landCyl = (r: number, h: number, top: number, side: number) => {
      const g = new THREE.Group();
      const body = inked(new THREE.CylinderGeometry(r * 0.92, r * 0.75, h, 24), toon(side), 1.02);
      body.position.y = -h / 2 - 0.25;
      const grass = inked(new THREE.CylinderGeometry(r + 0.1, r + 0.1, 0.5, 28), toon(top), 1.03);
      grass.position.y = -0.25;
      const under = new THREE.Mesh(new THREE.ConeGeometry(r * 0.75, Math.max(1.5, r * 1.2), 10), toon(side));
      under.position.y = -h - 0.25 - Math.max(1.5, r * 1.2) / 2;
      under.rotation.x = Math.PI;
      g.add(body, grass, under);
      return g;
    };
    const kit: Kit = {
      box: (x, top, z, w, d, o = {}) => {
        const h = o.h ?? 3;
        const m = landBox(w, h, d, o.color ?? th.ground, o.side ?? th.side);
        m.position.set(x, top, z);
        W.add(m);
        this.addSolid({ kind: "box", x, y: top, z, hx: w / 2, hz: d / 2, h: h + 0.5, mesh: m });
      },
      cyl: (x, top, z, r, o = {}) => {
        const h = o.h ?? 2.5;
        const m = landCyl(r, h, o.color ?? th.ground, o.side ?? th.side);
        m.position.set(x, top, z);
        W.add(m);
        this.addSolid({ kind: "cyl", x, y: top, z, r, h: h + 0.5, mesh: m });
      },
      mover: (x, top, z, w, d, dx, dy, dz, period) => {
        const m = landBox(w, 0.8, d, th.crystal, th.side);
        m.position.set(x, top, z);
        W.add(m);
        this.addSolid({ kind: "box", x, y: top, z, hx: w / 2, hz: d / 2, h: 1.3, mesh: m, mover: { base: [x, top, z], d: [dx, dy, dz], period } });
      },
      faller: (x, top, z, w, d) => {
        const m = landBox(w, 0.7, d, 0xe8c890, 0x9a7a5a);
        m.position.set(x, top, z);
        W.add(m);
        this.addSolid({ kind: "box", x, y: top, z, hx: w / 2, hz: d / 2, h: 1.2, mesh: m, faller: { home: [x, top, z], state: "idle", t: 0, vy: 0 } });
      },
      bounce: (x, top, z) => {
        const m = buildMushroom(th.lava ? 0xff9a3a : 0xff5a7a);
        m.position.set(x, top, z);
        W.add(m);
        this.addSolid({ kind: "cyl", x, y: top + 1.25, z, r: 1.05, h: 1.25, mesh: m, bounce: m.getObjectByName("cap")! });
      },
      seeds: (a, b, n) => {
        for (let i = 0; i < n; i++) {
          const t = n === 1 ? 0.5 : i / (n - 1);
          this.addSeed(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 1, a[2] + (b[2] - a[2]) * t);
        }
      },
      ring: (x, y, z, r, n) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          this.addSeed(x + Math.cos(a) * r, y + 1, z + Math.sin(a) * r);
        }
      },
      acorn: (x, top, z) => this.addAcorn(x, top + 1.3, z),
      beetle: (x, top, z, x2, z2) => {
        const mesh = buildBeetle();
        W.add(mesh);
        this.enemies.push({ kind: "beetle", mesh, a: [x, top, z], b: [x2, top, z2], t: Math.random() * 6, x, y: top, z, alive: true, dead: 0 });
      },
      bee: (x, y, z, x2, y2, z2) => {
        const mesh = buildBee();
        W.add(mesh);
        this.enemies.push({ kind: "bee", mesh, a: [x, y, z], b: [x2, y2, z2], t: Math.random() * 6, x, y, z, alive: true, dead: 0 });
      },
      spinner: (x, top, z, len, speed) => {
        const g = new THREE.Group();
        const post = inked(new THREE.CylinderGeometry(0.3, 0.4, 1.0, 10), toon(0x8a8478));
        post.position.y = 0.5;
        const bar = inked(new THREE.CylinderGeometry(0.22, 0.22, len * 2, 10), toon(0xff5a4a));
        bar.rotation.z = Math.PI / 2;
        bar.position.y = 0.62;
        for (const s of [-1, 1]) {
          const knob = inked(new THREE.SphereGeometry(0.32, 10, 8), toon(0xffe04a));
          knob.position.set(s * len, 0.62, 0);
          g.add(knob);
        }
        g.add(post, bar);
        g.position.set(x, top, z);
        W.add(g);
        this.spinners.push({ x, y: top, z, len, speed, group: g });
      },
      spikes: (x, top, z, w, d) => {
        const g = new THREE.Group();
        const nx = Math.max(1, Math.round(w / 0.6)), nz = Math.max(1, Math.round(d / 0.6));
        const geo = new THREE.ConeGeometry(0.22, 0.6, 6);
        const mat = toon(0xd8d8e0);
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
          const c = new THREE.Mesh(geo, mat);
          c.position.set(-w / 2 + (i + 0.5) * (w / nx), 0.3, -d / 2 + (j + 0.5) * (d / nz));
          g.add(c);
        }
        const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), toon(0x5a5a64));
        plate.position.y = 0.05;
        g.add(plate);
        g.position.set(x, top, z);
        W.add(g);
        this.spikes.push({ x, y: top, z, w, d });
      },
      crate: (x, top, z) => {
        const m = buildCrate();
        m.position.set(x, top + 0.5, z);
        W.add(m);
        this.addSolid({ kind: "box", x, y: top + 1, z, hx: 0.5, hz: 0.5, h: 1, mesh: m, crate: true });
      },
      checkpoint: (x, top, z) => {
        const f = buildFlag();
        f.group.position.set(x, top, z);
        W.add(f.group);
        this.flags.push({ x, y: top, z, cloth: f.cloth, on: false });
      },
      goal: (x, top, z) => this.addGoal(x, top, z),
      deco: (kind, x, top, z, s = 1) => {
        const m = kind === "tree" ? buildTree(th.leaf) : kind === "bush" ? buildBush(th.leaf, th.flower) : kind === "crystal" ? buildCrystal(th.crystal) : buildMushroom(0xc86aff);
        m.position.set(x, top, z);
        m.scale.setScalar(s);
        m.rotation.y = Math.random() * 6;
        W.add(m);
        if (kind === "tree" || kind === "shroom") this.addSolid({ kind: "cyl", x, y: top + (kind === "tree" ? 2 : 1.3) * s, z, r: (kind === "tree" ? 0.4 : 1.0) * s, h: 2 * s });
      },
      boss: (x, top, z, r) => {
        kit.cyl(x, top, z, r, { h: 4 });
        // A ring of castle pillars round the arena, with a gap to walk in.
        const n = Math.round((Math.PI * 2 * (r - 0.6)) / 2.0);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const px = x + Math.sin(a) * (r - 0.6), pz = z + Math.cos(a) * (r - 0.6);
          if (pz > z + r - 3 && Math.abs(px - x) < 2.5) continue;
          const p = inked(new THREE.CylinderGeometry(0.8, 0.9, 3, 10), toon(0xd8d4e8), 1.04);
          p.position.set(px, top + 1.5, pz);
          const cap = inked(new THREE.ConeGeometry(0.95, 1.1, 10), toon(0x8a6ac8), 1.04);
          cap.position.set(px, top + 3.55, pz);
          W.add(p, cap);
          this.addSolid({ kind: "cyl", x: px, y: top + 3, z: pz, r: 0.85, h: 3 });
        }
        this.bossInfo = { x, y: top, z, r };
        const rig = buildBaron();
        rig.root.position.set(x, top, z - 4);
        W.add(rig.root);
        this.baron = { rig, x, z: z - 4, facing: 0, hp: 3, state: "sleep", t: 0, dir: [0, 1] };
      },
      portal: (level, x, top, z, face) => {
        const lv = LEVELS[level];
        const p = buildPortal(lv.theme.crystal);
        p.group.position.set(x, top, z);
        p.group.rotation.y = face;
        W.add(p.group);
        this.portals.push({ level, x, y: top, z, disc: p.disc });
        const label = this.makeLabel(lv);
        label.position.set(x, top + 5.2, z);
        W.add(label);
      },
    };
    return kit;
  }

  private addSeed(x: number, y: number, z: number) {
    const m = buildSeed();
    m.position.set(x, y, z);
    this.world.add(m);
    this.seeds.push({ mesh: m, x, y, z, taken: false });
  }
  private addAcorn(x: number, y: number, z: number) {
    const index = this.acornCount++;
    const got = this.save.acorns[this.level.id]?.[index];
    const m = buildAcorn();
    m.position.set(x, y, z);
    if (got) m.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial) {
        o.material = o.material.clone();
        o.material.transparent = true;
        o.material.opacity = 0.35;
      }
    });
    this.world.add(m);
    this.acorns.push({ mesh: m, x, y, z, taken: false, index });
  }
  private addGoal(x: number, top: number, z: number) {
    const m = buildGoalFlower();
    m.position.set(x, top, z);
    this.world.add(m);
    this.goal = { x, y: top, z, mesh: m };
  }

  private makeLabel(lv: Level): THREE.Sprite {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 200;
    const g = c.getContext("2d")!;
    const have = this.totalAcorns(), open = have >= lv.needAcorns;
    const got = (this.save.acorns[lv.id] ?? []).filter(Boolean).length;
    g.fillStyle = "rgba(20,30,50,0.6)";
    g.beginPath();
    g.roundRect(8, 8, 496, 184, 36);
    g.fill();
    g.textAlign = "center";
    g.fillStyle = "#fff";
    g.font = "bold 58px Trebuchet MS, sans-serif";
    g.fillText(`${lv.emoji} ${lv.name}`, 256, 82);
    g.font = "bold 44px Trebuchet MS, sans-serif";
    g.fillStyle = open ? "#ffe46a" : "#ff9a9a";
    g.fillText(open ? `🌰 ${got}/3${this.save.done[lv.id] ? "  ✅" : ""}` : `🔒 Need 🌰 ${lv.needAcorns}`, 256, 154);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
    s.scale.set(5, 1.95, 1);
    return s;
  }

  private buildCloudSea() {
    const g = new THREE.Group();
    g.name = "cloudsea";
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), toon(0xffffff, { emissive: 0xc8d8f0, emissiveIntensity: 0.5 }));
    sea.rotation.x = -Math.PI / 2;
    g.add(sea);
    const puff = new THREE.IcosahedronGeometry(1, 2);
    const mat = toon(0xffffff, { emissive: 0xb8c8e8, emissiveIntensity: 0.45 });
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 220;
      const m = new THREE.Mesh(puff, mat);
      const r = 6 + Math.random() * 12;
      m.scale.set(r * 1.4, r * 0.6, r);
      m.position.set(Math.cos(a) * d, Math.random() * 4, Math.sin(a) * d - 60);
      g.add(m);
    }
    // A few fluffy clouds floating up high too.
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(puff, mat);
      const r = 5 + Math.random() * 6;
      m.scale.set(r * 1.6, r * 0.5, r);
      m.position.set((Math.random() - 0.5) * 400, 80 + Math.random() * 25, (Math.random() - 0.5) * 400 - 60);
      g.add(m);
    }
    this.scene.add(g);
  }

  // --- Input ----------------------------------------------------------------------------

  private bindInput() {
    window.addEventListener("keydown", (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (e.code === "Escape" && this.started && !this.finished) this.setPaused(true);
      if ((e.code === "Enter" || e.code === "Space") && this.finished) this.loadLevel(HUB);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    const canvas = this.renderer.domElement;
    canvas.addEventListener("click", () => {
      if (this.started && !this.paused && document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
    });
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 0 && document.pointerLockElement === canvas) this.pressed.add("Punch");
    });
    // Letting go of the mouse (Esc) pauses the game.
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement && this.started && !this.paused && !this.finished) this.setPaused(true);
    });
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      }
    });
  }

  private setPaused(p: boolean) {
    this.paused = p;
    if (p) this.renderSkins();
    this.el.pause.style.display = p ? "flex" : "none";
    if (p && document.pointerLockElement) document.exitPointerLock();
  }

  // --- Sound ----------------------------------------------------------------------------

  private beep(f0: number, f1: number, dur: number, type: OscillatorType = "square", vol = 0.08) {
    if (!this.audio) return;
    const a = this.audio, t = a.currentTime;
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

  // --- Main loop ------------------------------------------------------------------------

  private touch?: TouchControls;

  private frame() {
    requestAnimationFrame(() => this.frame());
    this.touch?.show(this.started && !this.paused && !this.finished);
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    if (!this.paused) {
      this.now += dt;
      this.update(dt);
    }
    this.pressed.clear();
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    this.updateSolids(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateBaron(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);
    this.animateHero(dt);
    this.updateHud();
    this.sun.position.copy(this.pos).add(new THREE.Vector3(30, 60, 20));
    this.sun.target.position.copy(this.pos);
    if (this.lava) (this.lava.material as THREE.MeshBasicMaterial).color.setHSL(this.lavaHue + Math.sin(this.now * 2) * 0.01, 1, 0.52 + Math.sin(this.now * 3) * 0.04);
  }

  private updateSolids(dt: number) {
    for (const s of this.solids) {
      s.dx = s.dy = s.dz = 0;
      if (s.mover) {
        const k = 0.5 - 0.5 * Math.cos((this.now / s.mover.period) * Math.PI * 2);
        const nx = s.mover.base[0] + s.mover.d[0] * k, ny = s.mover.base[1] + s.mover.d[1] * k, nz = s.mover.base[2] + s.mover.d[2] * k;
        s.dx = nx - s.x;
        s.dy = ny - s.y;
        s.dz = nz - s.z;
        s.x = nx;
        s.y = ny;
        s.z = nz;
        s.mesh!.position.set(nx, ny, nz);
      }
      if (s.faller) {
        const f = s.faller;
        f.t += dt;
        if (f.state === "shake") {
          s.mesh!.position.x = s.x + Math.sin(this.now * 60) * 0.06;
          if (f.t > 0.55) {
            f.state = "fall";
            f.t = 0;
            f.vy = 0;
          }
        } else if (f.state === "fall") {
          f.vy -= GRAVITY * 0.7 * dt;
          s.dy = f.vy * dt;
          s.y += s.dy;
          s.mesh!.position.set(s.x, s.y, s.z);
          if (f.t > 2) {
            f.state = "gone";
            f.t = 0;
            s.gone = true;
            s.mesh!.visible = false;
          }
        } else if (f.state === "gone" && f.t > 2.5) {
          f.state = "idle";
          s.gone = false;
          [s.x, s.y, s.z] = f.home;
          s.mesh!.position.set(s.x, s.y, s.z);
          s.mesh!.visible = true;
        }
      }
      if (s.bounce) s.bounce.scale.y = THREE.MathUtils.lerp(s.bounce.scale.y, 0.6, dt * 10);
    }
    for (const sp of this.spinners) sp.group.rotation.y += sp.speed * dt;
  }

  private moveInput(): [number, number] {
    const k = this.keys;
    let ix = 0, iz = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) iz -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) iz += 1;
    if (k.has("KeyA") || k.has("ArrowLeft")) ix -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) ix += 1;
    const l = Math.hypot(ix, iz);
    if (l === 0) return [0, 0];
    ix /= l;
    iz /= l;
    // Relative to the camera.
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return [ix * c + iz * s, -ix * s + iz * c];
  }

  private updatePlayer(dt: number) {
    if (this.finished) return;
    this.hurtT = Math.max(0, this.hurtT - dt);
    // Ride along on moving and falling platforms.
    if (this.onGround && this.ground) {
      this.pos.x += this.ground.dx;
      this.pos.z += this.ground.dz;
      this.pos.y += this.ground.dy;
    }
    const [mx, mz] = this.moveInput();
    const p = this.pressed;
    if (p.has("Space")) this.jumpBuffer = 0.13;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = this.onGround ? 0.1 : Math.max(0, this.coyote - dt);

    // Running.
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vel.x = this.dashDir[0] * DASH;
      this.vel.z = this.dashDir[1] * DASH;
      this.vel.y = Math.max(this.vel.y, -1);
    } else if (this.pounding === 0) {
      const accel = this.onGround ? 70 : 32;
      const tx = mx * RUN, tz = mz * RUN;
      const dvx = tx - this.vel.x, dvz = tz - this.vel.z, dl = Math.hypot(dvx, dvz);
      const step = Math.min(dl, accel * dt * (mx || mz ? 1 : this.onGround ? 1.4 : 0.3));
      if (dl > 0) {
        this.vel.x += (dvx / dl) * step;
        this.vel.z += (dvz / dl) * step;
      }
      if (mx || mz) this.facing += angleDiff(Math.atan2(mx, mz), this.facing) * Math.min(1, dt * 14);
    }

    // Jumping, double jumping, dashing and ground pounding.
    if (this.jumpBuffer > 0 && this.pounding === 0) {
      if (this.onGround || this.coyote > 0) {
        this.vel.y = JUMP;
        this.jumps = 1;
        this.onGround = false;
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.jumpCut = false;
        this.squash = -0.25;
        this.beep(300, 600, 0.12, "square", 0.05);
      } else if (this.jumps < 2) {
        this.vel.y = DOUBLE_JUMP;
        this.jumps = 2;
        this.jumpBuffer = 0;
        this.jumpCut = false;
        this.flip = 1;
        this.puff(this.pos.x, this.pos.y, this.pos.z, 0xffffff, 6, 2);
        this.beep(450, 900, 0.15, "square", 0.05);
      }
    }
    if (!this.keys.has("Space") && this.vel.y > 4 && !this.jumpCut && this.jumps > 0) {
      this.vel.y *= 0.55;
      this.jumpCut = true;
    }
    if ((p.has("ShiftLeft") || p.has("ShiftRight")) && this.canDash && this.dashT <= 0 && this.pounding === 0) {
      this.canDash = false;
      this.dashT = 0.2;
      this.dashDir = mx || mz ? [mx, mz] : [Math.sin(this.facing), Math.cos(this.facing)];
      this.facing = Math.atan2(this.dashDir[0], this.dashDir[1]);
      this.beep(200, 90, 0.18, "sawtooth", 0.05);
      this.puff(this.pos.x, this.pos.y + 0.5, this.pos.z, 0xffffff, 5, 1.5);
    }
    if ((p.has("KeyX") || p.has("KeyC") || p.has("ControlLeft")) && !this.onGround && this.pounding === 0) {
      this.pounding = 0.18;
      this.dashT = 0;
      this.vel.set(0, 0, 0);
      this.flip = 1;
    }
    if (this.pounding > 0) {
      this.pounding -= dt;
      this.vel.set(0, 0, 0);
      if (this.pounding <= 0) {
        this.pounding = -1;
        this.vel.y = -28;
      }
    } else {
      this.vel.y -= GRAVITY * dt;
      if (this.vel.y < -30) this.vel.y = -30;
    }

    // Punch!
    this.punchCool = Math.max(0, this.punchCool - dt);
    this.punchT = Math.max(0, this.punchT - dt);
    if ((p.has("KeyF") || p.has("Punch")) && this.punchCool <= 0 && this.pounding === 0) this.punch();

    // Move in small steps so you never pass through thin platforms.
    const steps = Math.ceil((Math.hypot(this.vel.x, this.vel.y, this.vel.z) * dt) / 0.25) || 1;
    const sdt = dt / steps;
    const wasGround = this.onGround;
    const fallSpeed = this.vel.y;
    this.onGround = false;
    this.ground = undefined;
    for (let i = 0; i < steps; i++) {
      this.pos.x += this.vel.x * sdt;
      this.pos.z += this.vel.z * sdt;
      this.pushOut();
      const prevY = this.pos.y;
      this.pos.y += this.vel.y * sdt;
      this.landOrBonk(prevY);
    }
    if (this.onGround && !wasGround) this.landed(fallSpeed);
    // Remember the last solid ground you stood on (not moving, falling or bouncy things).
    const gs = this.ground as Solid | undefined;
    if (this.onGround && gs && !gs.mover && !gs.faller && !gs.crate && !gs.bounce && this.hurtT <= 0) {
      this.visited.add(gs);
      if (gs.kind === "box") this.safe.set(clamp(this.pos.x, gs.x - gs.hx + 0.7, gs.x + gs.hx - 0.7), gs.y + 0.01, clamp(this.pos.z, gs.z - gs.hz + 0.7, gs.z + gs.hz - 0.7));
      else {
        const ox = this.pos.x - gs.x, oz = this.pos.z - gs.z, od = Math.hypot(ox, oz), lim = Math.max(0, gs.r - 0.7);
        const k = od > lim ? lim / od : 1;
        this.safe.set(gs.x + ox * k, gs.y + 0.01, gs.z + oz * k);
      }
    }

    // Hazards.
    for (const sp of this.spikes) {
      if (this.pos.y < sp.y + 0.55 && this.pos.y > sp.y - 0.2 && Math.abs(this.pos.x - sp.x) < sp.w / 2 + 0.2 && Math.abs(this.pos.z - sp.z) < sp.d / 2 + 0.2) {
        this.hurt(sp.x, sp.z);
        this.vel.y = 10;
      }
    }
    for (const sp of this.spinners) {
      if (this.pos.y > sp.y + 0.95 || this.pos.y + HEIGHT < sp.y + 0.35) continue;
      const a = sp.group.rotation.y;
      const ax = Math.cos(a), az = -Math.sin(a);
      const rx = this.pos.x - sp.x, rz = this.pos.z - sp.z;
      const along = clamp(rx * ax + rz * az, -sp.len, sp.len);
      const cx = sp.x + ax * along, cz = sp.z + az * along;
      if (Math.hypot(this.pos.x - cx, this.pos.z - cz) < RADIUS + 0.28) this.hurt(cx, cz);
    }
    // Checkpoints.
    for (const f of this.flags) {
      if (!f.on && Math.hypot(this.pos.x - f.x, this.pos.z - f.z) < 1.6 && Math.abs(this.pos.y - f.y) < 2.5) {
        f.on = true;
        (f.cloth.material as THREE.Material) = toon(0x4ad86a, { side: THREE.DoubleSide });
        this.respawn.set(f.x, f.y + 0.01, f.z);
        this.hearts = MAX_HEARTS;
        this.toast("🚩 Checkpoint! Hearts filled up.");
        this.beep(500, 1000, 0.25, "triangle", 0.08);
        this.puff(f.x, f.y + 2, f.z, 0x4ad86a, 10, 3);
      }
    }
    // Goal flower.
    const g = this.goal;
    if (g && Math.hypot(this.pos.x - g.x, this.pos.z - g.z) < 1.8 && this.pos.y > g.y - 1 && this.pos.y < g.y + 4) this.finishLevel();
    // Portals in the hub.
    for (const pt of this.portals) {
      if (Math.hypot(this.pos.x - pt.x, this.pos.z - pt.z) < 1.5 && this.pos.y < pt.y + 3) {
        const lv = LEVELS[pt.level];
        if (this.totalAcorns() >= lv.needAcorns) {
          this.beep(300, 1200, 0.4, "triangle", 0.08);
          this.loadLevel(lv);
          return;
        }
        if (this.now > this.toastUntil - 2) this.toast(`🔒 ${lv.name} needs 🌰 ${lv.needAcorns} Golden Acorns. You have ${this.totalAcorns()}. Find more in the other worlds!`);
        const ox = this.pos.x - pt.x, oz = this.pos.z - pt.z, od = Math.hypot(ox, oz) || 1;
        this.pos.x = pt.x + (ox / od) * 1.5;
        this.pos.z = pt.z + (oz / od) * 1.5;
      }
    }
    // Fell off!
    if (this.pos.y < this.level.theme.killY) {
      this.hearts--;
      this.beep(500, 80, 0.5, "sawtooth", 0.06);
      if (this.hearts <= 0) {
        this.hearts = MAX_HEARTS;
        this.toast("💫 Oops! You're back on the closest land. Hearts refilled!");
      } else this.toast(`💨 Whoops! You fell. Back on the closest land. ${"❤️".repeat(this.hearts)} left.`);
      this.pos.copy(this.closestLand(this.pos.x, this.pos.z));
      this.vel.set(0, 0, 0);
      this.pounding = 0;
      this.dashT = 0;
      this.hurtT = 1;
      this.camY = this.pos.y;
    }
  }

  /** Push Sprout out of walls and the sides of platforms. */
  private pushOut() {
    const p = this.pos;
    for (const s of this.solids) {
      if (s.gone) continue;
      if (p.y >= s.y - 0.05 || p.y + HEIGHT <= s.y - s.h) continue;
      if (s.kind === "box") {
        const cx = clamp(p.x, s.x - s.hx, s.x + s.hx), cz = clamp(p.z, s.z - s.hz, s.z + s.hz);
        let dx = p.x - cx, dz = p.z - cz;
        const d = Math.hypot(dx, dz);
        if (d >= RADIUS) continue;
        // Dashing into a crate smashes it.
        if (s.crate && this.dashT > 0) {
          this.smashCrate(s);
          continue;
        }
        if (d > 0.0001) {
          p.x = cx + (dx / d) * RADIUS;
          p.z = cz + (dz / d) * RADIUS;
        } else {
          // Inside: push out the shortest way.
          const px = s.hx - Math.abs(p.x - s.x), pz = s.hz - Math.abs(p.z - s.z);
          if (px < pz) p.x = s.x + Math.sign(p.x - s.x || 1) * (s.hx + RADIUS);
          else p.z = s.z + Math.sign(p.z - s.z || 1) * (s.hz + RADIUS);
          dx = dz = 0;
        }
      } else {
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), min = s.r + RADIUS;
        if (d >= min) continue;
        const k = d > 0.0001 ? min / d : 1;
        p.x = s.x + (d > 0.0001 ? dx * k : min);
        p.z = s.z + dz * k;
      }
    }
  }

  private overTop(s: Solid, x: number, z: number, margin: number) {
    if (s.kind === "box") return Math.abs(x - s.x) <= s.hx + margin && Math.abs(z - s.z) <= s.hz + margin;
    return Math.hypot(x - s.x, z - s.z) <= s.r + margin;
  }

  private landOrBonk(prevY: number) {
    const p = this.pos;
    for (const s of this.solids) {
      if (s.gone) continue;
      if (this.vel.y <= 0 && prevY >= s.y - 0.06 && p.y <= s.y && this.overTop(s, p.x, p.z, RADIUS * 0.6)) {
        p.y = s.y;
        if (s.bounce) {
          this.vel.y = BOUNCE;
          this.jumps = 1;
          this.canDash = true;
          this.pounding = 0;
          this.flip = 1;
          s.bounce.scale.y = 0.25;
          this.beep(200, 900, 0.3, "triangle", 0.09);
          continue;
        }
        if (s.crate && this.pounding < 0) {
          this.smashCrate(s);
          continue;
        }
        this.vel.y = 0;
        this.onGround = true;
        this.ground = s;
        if (s.faller && s.faller.state === "idle") {
          s.faller.state = "shake";
          s.faller.t = 0;
        }
      } else if (this.vel.y > 0 && prevY + HEIGHT <= s.y - s.h + 0.05 && p.y + HEIGHT > s.y - s.h && this.overTop(s, p.x, p.z, 0)) {
        p.y = s.y - s.h - HEIGHT;
        this.vel.y = 0;
        if (s.crate) this.smashCrate(s);
      }
    }
  }

  private landed(fallSpeed: number) {
    this.jumps = 0;
    this.canDash = true;
    this.squash = Math.min(0.35, -fallSpeed * 0.015);
    if (this.pounding < 0) {
      this.pounding = 0;
      this.squash = 0.4;
      this.puff(this.pos.x, this.pos.y + 0.1, this.pos.z, 0xe8dcc0, 14, 5);
      this.beep(120, 40, 0.25, "sawtooth", 0.09);
      // A ground pound knocks out nearby enemies too.
      for (const e of this.enemies) if (e.alive && Math.hypot(e.x - this.pos.x, e.z - this.pos.z) < 2.5 && Math.abs(e.y - this.pos.y) < 1.5) this.squish(e);
    } else if (fallSpeed < -14) this.puff(this.pos.x, this.pos.y + 0.1, this.pos.z, 0xe8dcc0, 6, 2);
  }

  private smashCrate(s: Solid) {
    s.gone = true;
    s.mesh!.visible = false;
    this.seedsGot += 5;
    this.addHealSeeds(5);
    if (this.hearts < MAX_HEARTS) {
      this.hearts++;
      this.toast("📦 Crash! +5 seeds and ❤️ +1 heart");
    } else this.toast("📦 Crash! +5 seeds");
    this.puff(s.x, s.y - 0.5, s.z, 0xc8904a, 12, 5);
    this.puff(s.x, s.y, s.z, 0xffe46a, 8, 4);
    this.beep(180, 60, 0.2, "square", 0.08);
    setTimeout(() => this.beep(900, 1400, 0.12, "square", 0.04), 80);
    if (this.vel.y < 0 && !this.onGround) this.vel.y = 7;
  }

  /** The nearest safe spot on land you've already stood on (never somewhere ahead of you). */
  private closestLand(x: number, z: number): THREE.Vector3 {
    let best = this.safe.clone(), bestD = Infinity;
    for (const s of this.solids) {
      if (s.gone || s.mover || s.faller || s.crate || s.bounce || !s.mesh || !this.visited.has(s)) continue;
      let px: number, pz: number;
      if (s.kind === "box") {
        if (s.hx < 0.8 || s.hz < 0.8) continue;
        px = clamp(x, s.x - s.hx + 0.7, s.x + s.hx - 0.7);
        pz = clamp(z, s.z - s.hz + 0.7, s.z + s.hz - 0.7);
      } else {
        if (s.r < 0.9) continue;
        const ox = x - s.x, oz = z - s.z, od = Math.hypot(ox, oz), lim = s.r - 0.7, k = od > lim ? lim / od : 1;
        px = s.x + ox * k;
        pz = s.z + oz * k;
      }
      // Don't put Sprout down on spikes or inside another thing.
      if (this.spikes.some((sp) => Math.abs(px - sp.x) < sp.w / 2 + 0.6 && Math.abs(pz - sp.z) < sp.d / 2 + 0.6 && Math.abs(s.y - sp.y) < 0.5)) continue;
      if (this.solids.some((o) => o !== s && !o.gone && o.y > s.y + 0.2 && o.y - o.h < s.y + HEIGHT && this.overTop(o, px, pz, RADIUS))) continue;
      const d = Math.hypot(px - x, pz - z);
      if (d < bestD) {
        bestD = d;
        best = new THREE.Vector3(px, s.y + 0.01, pz);
      }
    }
    return best;
  }

  /** Every 20 seeds heals one heart. */
  private addHealSeeds(n: number) {
    this.healSeeds += n;
    while (this.healSeeds >= 20) {
      this.healSeeds -= 20;
      if (this.hearts < MAX_HEARTS) {
        this.hearts++;
        this.toast("❤️ 20 seeds! You healed a heart.");
        this.beep(660, 990, 0.25, "triangle", 0.07);
        this.puff(this.pos.x, this.pos.y + 1, this.pos.z, 0xff6a8a, 10, 3);
      }
    }
  }

  /** A quick punch in front of Sprout. Knocks out enemies and smashes crates. */
  private punch() {
    this.punchT = 0.22;
    this.punchCool = 0.35;
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    if (this.onGround) {
      this.vel.x += fx * 4;
      this.vel.z += fz * 4;
    }
    const hx = this.pos.x + fx * 1.0, hy = this.pos.y + 0.6, hz = this.pos.z + fz * 1.0;
    this.beep(220, 120, 0.08, "square", 0.05);
    let hit = false;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - hx, e.z - hz) < 1.4 && Math.abs(e.y + 0.3 - hy) < 1.3) {
        this.squish(e);
        hit = true;
      }
    }
    for (const sd of this.solids) {
      if (sd.crate && !sd.gone && Math.hypot(sd.x - hx, sd.z - hz) < 1.3 && Math.abs(sd.y - 0.5 - hy) < 1.2) {
        this.smashCrate(sd);
        hit = true;
      }
    }
    const b = this.baron, info = this.bossInfo;
    if (b && info && b.state === "dizzy") {
      const bx = b.x + Math.sin(b.facing) * 2.3, bz = b.z + Math.cos(b.facing) * 2.3;
      if (Math.hypot(bx - hx, bz - hz) < 2.2 && Math.abs(info.y + 1.2 - hy) < 2) {
        this.hitBaron();
        hit = true;
      }
    }
    this.puff(hx, hy, hz, hit ? 0xffe46a : 0xffffff, hit ? 12 : 5, hit ? 4 : 2);
    // A whoosh ring in front of Sprout.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
    ring.position.set(hx, hy, hz);
    ring.lookAt(this.pos.x, hy, this.pos.z);
    this.scene.add(ring);
    this.particles.push({ mesh: ring, vx: fx * 3, vy: 0, vz: fz * 3, life: 0.25, max: 0.25, grow: 2 });
    if (hit) {
      // POW!
      const pow = new THREE.Sprite(new THREE.SpriteMaterial({ map: POW_TEX, transparent: true, depthWrite: false, depthTest: false }));
      pow.position.set(hx, hy + 1, hz);
      this.scene.add(pow);
      this.particles.push({ mesh: pow, vx: 0, vy: 2, vz: 0, life: 0.5, max: 0.5, grow: 1.6 });
      this.beep(160, 60, 0.15, "square", 0.09);
    }
  }

  private hitBaron() {
    const b = this.baron!;
    b.hp--;
    b.state = "hurt";
    b.t = 0.6;
    this.beep(600, 150, 0.3, "square", 0.1);
  }

  private hurt(fromX: number, fromZ: number) {
    if (this.hurtT > 0) return;
    this.hearts--;
    this.hurtT = 1.3;
    const dx = this.pos.x - fromX, dz = this.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
    this.vel.x = (dx / d) * 9;
    this.vel.z = (dz / d) * 9;
    this.vel.y = 8;
    this.dashT = 0;
    this.pounding = 0;
    this.beep(400, 100, 0.3, "sawtooth", 0.07);
    if (this.hearts <= 0) {
      this.hearts = MAX_HEARTS;
      this.pos.copy(this.closestLand(this.pos.x, this.pos.z));
      this.vel.set(0, 0, 0);
      this.camY = this.pos.y;
      this.toast("💫 Ouch! You're back on the closest land. Hearts refilled!");
    }
  }

  // --- Enemies --------------------------------------------------------------------------

  private squish(e: Enemy) {
    e.alive = false;
    e.dead = 0.4;
    this.seedsGot += 2;
    this.puff(e.x, e.y + 0.4, e.z, e.kind === "bee" ? 0xffc83a : 0x8a6aff, 12, 4);
    this.beep(700, 200, 0.2, "square", 0.07);
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      if (!e.alive) {
        if (e.dead > 0) {
          e.dead -= dt;
          e.mesh.scale.set(1.3, Math.max(0.05, e.dead * 2), 1.3);
          if (e.dead <= 0) e.mesh.visible = false;
        }
        continue;
      }
      e.t += dt;
      const speed = e.kind === "beetle" ? 2.2 : 1.6;
      const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1], e.b[2] - e.a[2]) || 1;
      const k = 0.5 - 0.5 * Math.cos((e.t * speed * Math.PI) / len);
      const nx = e.a[0] + (e.b[0] - e.a[0]) * k, nz = e.a[2] + (e.b[2] - e.a[2]) * k;
      let ny = e.a[1] + (e.b[1] - e.a[1]) * k;
      if (e.kind === "bee") ny += Math.sin(e.t * 3) * 0.4;
      if (Math.hypot(nx - e.x, nz - e.z) > 0.001) e.mesh.rotation.y = Math.atan2(nx - e.x, nz - e.z);
      e.x = nx;
      e.y = ny;
      e.z = nz;
      e.mesh.position.set(nx, ny, nz);
      if (e.kind === "bee") {
        const flap = Math.sin(this.now * 40) * 0.5;
        e.mesh.getObjectByName("wingL")!.rotation.z = flap;
        e.mesh.getObjectByName("wingR")!.rotation.z = -flap;
      } else e.mesh.children.forEach((c, i) => c.name === "leg" && (c.rotation.x = Math.sin(this.now * 14 + i) * 0.4));
      // Jump on them to squish them; touch them from the side and you get hurt.
      const top = e.kind === "bee" ? e.y + 0.3 : e.y + 0.6;
      const d = Math.hypot(this.pos.x - e.x, this.pos.z - e.z);
      if (d < 0.95 && this.pos.y < top + 0.4 && this.pos.y + HEIGHT > e.y - 0.3) {
        if (this.vel.y < 0 && this.pos.y > top - 0.45) {
          this.squish(e);
          this.vel.y = this.keys.has("Space") ? 15 : 11;
          this.jumps = 1;
          this.canDash = true;
          this.pounding = 0;
        } else this.hurt(e.x, e.z);
      }
    }
  }

  private updateBaron(dt: number) {
    const b = this.baron, info = this.bossInfo;
    if (!b || !info) return;
    const rig = b.rig;
    const dx = this.pos.x - b.x, dz = this.pos.z - b.z, d = Math.hypot(dx, dz) || 1;
    b.t -= dt;
    const fast = b.hp <= 1 ? 1.4 : b.hp === 2 ? 1.15 : 1;
    rig.stars.visible = b.state === "dizzy";
    rig.stars.rotation.y += dt * 4;
    rig.body.rotation.x = 0;
    switch (b.state) {
      case "sleep":
        if (Math.hypot(this.pos.x - info.x, this.pos.z - info.z) < info.r - 2.5 && Math.abs(this.pos.y - info.y) < 3) {
          b.state = "walk";
          b.t = 2;
          this.toast("👑 BARON BRAMBLE: Who dares enter MY castle?! When he bonks into the wall and gets dizzy, jump on his head or punch his face!", 6000);
          this.beep(120, 60, 0.6, "sawtooth", 0.1);
        }
        break;
      case "walk":
        b.facing += angleDiff(Math.atan2(dx, dz), b.facing) * Math.min(1, dt * 3);
        if (d > 4) {
          b.x += Math.sin(b.facing) * 2.2 * fast * dt;
          b.z += Math.cos(b.facing) * 2.2 * fast * dt;
        }
        if (b.t <= 0) {
          b.state = "windup";
          b.t = 0.9 / fast;
        }
        break;
      case "windup":
        b.facing += angleDiff(Math.atan2(dx, dz), b.facing) * Math.min(1, dt * 6);
        rig.body.rotation.x = 0.2;
        rig.body.position.x = Math.sin(this.now * 50) * 0.08;
        if (b.t <= 0) {
          b.state = "charge";
          b.t = 1.8;
          b.dir = [Math.sin(b.facing), Math.cos(b.facing)];
          this.beep(90, 200, 0.4, "sawtooth", 0.08);
        }
        break;
      case "charge": {
        b.x += b.dir[0] * 13 * fast * dt;
        b.z += b.dir[1] * 13 * fast * dt;
        const ox = b.x - info.x, oz = b.z - info.z, od = Math.hypot(ox, oz);
        if (od > info.r - 3.2 || b.t <= 0) {
          // BONK into the castle wall: dizzy!
          b.x = info.x + (ox / od) * Math.min(od, info.r - 3.2);
          b.z = info.z + (oz / od) * Math.min(od, info.r - 3.2);
          b.state = "dizzy";
          b.t = 3;
          this.puff(b.x + b.dir[0] * 2, info.y + 1.5, b.z + b.dir[1] * 2, 0xfff060, 14, 5);
          this.beep(150, 50, 0.4, "square", 0.1);
        }
        break;
      }
      case "dizzy":
        rig.body.rotation.z = Math.sin(this.now * 6) * 0.08;
        if (b.t <= 0) {
          b.state = "walk";
          b.t = 2.2;
          rig.body.rotation.z = 0;
        }
        break;
      case "hurt":
        rig.body.scale.y = 0.7 + (1 - Math.min(1, b.t / 0.6)) * 0.3;
        if (b.t <= 0) {
          rig.body.scale.y = 1;
          if (b.hp <= 0) {
            b.state = "dead";
            b.t = 1.5;
          } else {
            b.state = "walk";
            b.t = 1.5;
            this.toast(b.hp === 2 ? "👑 BARON BRAMBLE: Grr! Lucky hop!" : "👑 BARON BRAMBLE: I'm SUPER angry now!!");
          }
        }
        break;
      case "dead":
        rig.root.scale.setScalar(Math.max(0.01, b.t / 1.5));
        rig.root.rotation.y += dt * 10;
        if (b.t <= 0) {
          this.world.remove(rig.root);
          this.baron = undefined;
          this.puff(b.x, info.y + 1, b.z, 0xffe46a, 30, 7);
          this.beep(400, 1600, 0.8, "triangle", 0.1);
          this.toast("🌞 You beat Baron Bramble! The sunshine is back! Grab the Golden Acorn and the Goal Flower!", 7000);
          this.addAcorn(info.x - 3, info.y + 1.3, info.z);
          this.addGoal(info.x + 2, info.y, info.z);
        }
        return;
    }
    rig.root.position.set(b.x, info.y, b.z);
    rig.root.rotation.y = b.facing;
    rig.legs.forEach((l, i) => (l.rotation.x = b.state === "walk" || b.state === "charge" ? Math.sin(this.now * (b.state === "charge" ? 24 : 10) + i) * 0.5 : 0));
    for (const e of rig.eyes) (e.material as THREE.MeshBasicMaterial).color.set(b.state === "dizzy" ? 0xffffff : b.state === "windup" ? 0xffe040 : 0xff3a3a);
    // Stomp his head while he's dizzy! Otherwise, don't touch him.
    const hx = b.x + Math.sin(b.facing) * 1.2, hz = b.z + Math.cos(b.facing) * 1.2;
    const near = Math.hypot(this.pos.x - hx, this.pos.z - hz) < 2.6;
    const topY = info.y + 2.4;
    if (near && this.pos.y < topY + 0.4) {
      if (b.state === "dizzy" && this.vel.y < 0 && this.pos.y > topY - 0.7) {
        this.hitBaron();
        this.vel.y = 15;
        this.jumps = 1;
        this.canDash = true;
        this.pounding = 0;
        this.puff(hx, topY, hz, 0xffffff, 14, 5);
      } else if (b.state !== "hurt" && b.state !== "sleep") {
        this.hurt(b.x, b.z);
      } else if (b.state === "sleep" || b.state === "hurt") {
        // Just get pushed off.
        const ox = this.pos.x - hx, oz = this.pos.z - hz, od = Math.hypot(ox, oz) || 1;
        this.pos.x = hx + (ox / od) * 2.6;
        this.pos.z = hz + (oz / od) * 2.6;
      }
    }
  }

  // --- Seeds, acorns, sparkles --------------------------------------------------------------

  private updatePickups(dt: number) {
    const px = this.pos.x, py = this.pos.y + 0.6, pz = this.pos.z;
    for (const s of this.seeds) {
      if (s.taken) continue;
      s.mesh.rotation.y += dt * 3;
      s.mesh.position.y = s.y + Math.sin(this.now * 3 + s.x) * 0.1;
      if (Math.abs(px - s.x) < 0.9 && Math.abs(pz - s.z) < 0.9 && Math.abs(py - s.y) < 1.1) {
        s.taken = true;
        s.mesh.visible = false;
        this.seedsGot++;
        this.addHealSeeds(1);
        this.puff(s.x, s.y, s.z, 0xffe46a, 4, 2);
        this.beep(1100 + (this.seedsGot % 5) * 90, 1700, 0.08, "square", 0.035);
      }
    }
    for (const a of this.acorns) {
      if (a.taken) continue;
      a.mesh.rotation.y += dt * 2;
      a.mesh.position.y = a.y + Math.sin(this.now * 2.5) * 0.15;
      if (Math.hypot(px - a.x, pz - a.z) < 1.2 && Math.abs(py - a.y) < 1.4) {
        a.taken = true;
        a.mesh.visible = false;
        const list = (this.save.acorns[this.level.id] ??= [false, false, false]);
        const isNew = !list[a.index!];
        list[a.index!] = true;
        this.writeSave();
        this.puff(a.x, a.y, a.z, 0xffd040, 24, 6);
        this.beep(600, 1200, 0.15, "square", 0.07);
        setTimeout(() => this.beep(900, 1800, 0.3, "triangle", 0.08), 140);
        this.toast(isNew ? `🌰 GOLDEN ACORN! (${list.filter(Boolean).length}/3 in this world · ${this.totalAcorns()} total)` : "🌰 You already had this acorn, but it's still shiny!");
      }
    }
    if (this.goal) {
      const head = this.goal.mesh.getObjectByName("head")!;
      head.rotation.z += dt * 0.8;
      head.position.y = 3.2 + Math.sin(this.now * 2) * 0.1;
    }
    for (const pt of this.portals) {
      const open = this.totalAcorns() >= LEVELS[pt.level].needAcorns;
      (pt.disc.material as THREE.MeshBasicMaterial).opacity = open ? 0.55 + Math.sin(this.now * 3 + pt.level) * 0.15 : 0.15;
    }
  }

  private puff(x: number, y: number, z: number, color: number, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(PUFF_GEO, glow(color, 0.9));
      m.position.set(x, y, z);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.particles.push({ mesh: m, vx: Math.cos(a) * s, vy: speed * 0.6 * Math.random() + 1, vz: Math.sin(a) * s, life: 0.6, max: 0.6 });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 9 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.grow) {
        const k = 1 - p.life / p.max;
        p.mesh.scale.setScalar(0.3 + k * p.grow);
        p.mesh.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | THREE.SpriteMaterial | undefined;
          if (m) m.opacity = 1 - k;
        });
      } else p.mesh.scale.setScalar(Math.max(0.01, p.life / p.max));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose());
        this.particles.splice(i, 1);
      }
    }
  }

  // --- Finishing a world ----------------------------------------------------------------------

  private finishLevel() {
    if (this.finished) return;
    this.finished = true;
    const id = this.level.id;
    const first = !this.save.done[id];
    this.save.done[id] = true;
    this.save.best[id] = Math.max(this.save.best[id] ?? 0, this.seedsGot);
    const boss = this.level.id === "castle";
    if (boss) this.save.won = true;
    this.writeSave();
    const got = (this.save.acorns[id] ?? []).filter(Boolean).length;
    this.beep(523, 523, 0.15, "square", 0.06);
    setTimeout(() => this.beep(659, 659, 0.15, "square", 0.06), 150);
    setTimeout(() => this.beep(784, 784, 0.15, "square", 0.06), 300);
    setTimeout(() => this.beep(1046, 1046, 0.4, "triangle", 0.08), 450);
    const d = this.el.done;
    d.innerHTML = boss
      ? `<div style="font-size:54px">🌞🏆🌞</div><div style="font-size:40px;font-weight:900">YOU SAVED THE SKY GARDEN!</div><div style="font-size:20px;max-width:560px">Baron Bramble is beaten and the sunshine is back. Sprout is the hero of the Sky Garden!<br>Go back and find every Golden Acorn you missed.</div><div style="font-size:24px">🌱 ${this.seedsGot} seeds · 🌰 ${got}/3 here · ${this.totalAcorns()}/${LEVELS.length * 3} total</div><div style="font-size:18px;opacity:0.85">Press Enter or click to go back to the garden</div>`
      : `<div style="font-size:54px">🌸</div><div style="font-size:40px;font-weight:900">${this.level.name} ${first ? "cleared!" : "cleared again!"}</div><div style="font-size:24px">🌱 ${this.seedsGot} seeds (best ${this.save.best[id]}) · 🌰 ${got}/3 Golden Acorns</div><div style="font-size:18px">${got < 3 ? "There are still acorns hiding in this world..." : "You found every acorn here! ⭐"}</div><div style="font-size:18px;opacity:0.85">Press Enter or click to go back to the garden</div>`;
    d.style.display = "flex";
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // --- Camera and Sprout's animation ---------------------------------------------------------

  private updateCamera(dt: number) {
    if (this.keys.has("KeyQ")) this.yaw += dt * 2.2;
    if (this.keys.has("KeyE")) this.yaw -= dt * 2.2;
    this.yaw -= this.mouseDX * 0.0028;
    this.pitch = clamp(this.pitch + this.mouseDY * 0.002, 0.05, 1.2);
    this.mouseDX = this.mouseDY = 0;
    // Follow up and down smoothly, but don't jiggle with every jump.
    const targetY = this.onGround || this.pos.y < this.camY ? this.pos.y : this.camY + Math.max(0, this.pos.y - this.camY - 3);
    this.camY += (targetY - this.camY) * Math.min(1, dt * (this.pos.y < this.camY - 1 ? 8 : 4));
    const dist = 9;
    const tx = this.pos.x, ty = this.camY + 1.3, tz = this.pos.z;
    this.camera.position.set(tx + Math.sin(this.yaw) * Math.cos(this.pitch) * dist, ty + Math.sin(this.pitch) * dist, tz + Math.cos(this.yaw) * Math.cos(this.pitch) * dist);
    this.camera.lookAt(tx, ty, tz);
    const sky = this.scene.getObjectByName("sky")!;
    sky.position.copy(this.camera.position);
    const sea = this.scene.getObjectByName("cloudsea")!;
    sea.position.x = this.pos.x;
    sea.position.z = this.pos.z + 60;
  }

  private animateHero(dt: number) {
    const h = this.hero;
    h.root.position.copy(this.pos);
    h.root.rotation.y = this.facing;
    h.root.visible = !(this.hurtT > 0 && Math.floor(this.now * 15) % 2 === 0);
    const speed = Math.hypot(this.vel.x, this.vel.z);
    // Squash when landing, stretch when jumping.
    this.squash += (0 - this.squash) * Math.min(1, dt * 10);
    const sq = this.onGround ? this.squash : clamp(-this.vel.y * 0.012, -0.2, 0.15);
    h.body.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
    // Flip on double jump and ground pound.
    if (this.flip > 0) {
      this.flip = Math.max(0, this.flip - dt * 3.2);
      h.body.rotation.x = (1 - this.flip) * Math.PI * 2;
      h.body.position.y = 0.6 - Math.cos((1 - this.flip) * Math.PI * 2) * 0.6;
    } else {
      h.body.rotation.x = this.dashT > 0 ? 0.5 : 0;
      h.body.position.y = 0;
    }
    if (this.onGround && speed > 0.5) {
      this.walkT += dt * speed * 1.6;
      const s = Math.sin(this.walkT);
      h.footL.position.set(-0.18, 0.1 + Math.max(0, s) * 0.18, 0.04 + s * 0.22);
      h.footR.position.set(0.18, 0.1 + Math.max(0, -s) * 0.18, 0.04 - s * 0.22);
      h.handL.position.set(-0.53, 0.55, 0.05 - s * 0.2);
      h.handR.position.set(0.53, 0.55, 0.05 + s * 0.2);
      h.body.position.y += Math.abs(Math.cos(this.walkT)) * 0.06;
    } else {
      const air = !this.onGround;
      h.footL.position.set(-0.18, air ? 0.2 : 0.1, air ? 0.12 : 0.04);
      h.footR.position.set(0.18, air ? 0.05 : 0.1, air ? -0.06 : 0.04);
      h.handL.position.set(air ? -0.55 : -0.53, air ? 0.85 : 0.55 + Math.sin(this.now * 2) * 0.02, 0.05);
      h.handR.position.set(air ? 0.55 : 0.53, air ? 0.85 : 0.55 + Math.sin(this.now * 2) * 0.02, 0.05);
    }
    if (this.punchT > 0) {
      const k = Math.sin((1 - this.punchT / 0.22) * Math.PI);
      h.handR.position.set(0.25 - k * 0.15, 0.65, 0.05 + k * 1.0);
      h.handR.scale.setScalar(1 + k * 1.3);
      h.body.rotation.y = -k * 0.5;
      h.body.rotation.x += k * 0.25;
      h.body.position.z = k * 0.2;
    } else {
      h.handR.scale.setScalar(1);
      h.body.rotation.y = 0;
      h.body.position.z = 0;
    }
    h.leaves.rotation.z = Math.sin(this.now * 3) * 0.1 + (this.onGround ? 0 : clamp(this.vel.y * -0.03, -0.3, 0.4));
    h.leaves.rotation.x = -speed * 0.03;
    // Blob shadow on whatever is underneath, to help you land.
    let best = -Infinity;
    for (const s of this.solids) if (!s.gone && s.y <= this.pos.y + 0.05 && s.y > best && this.overTop(s, this.pos.x, this.pos.z, 0)) best = s.y;
    this.shadow.visible = best > -Infinity;
    if (this.shadow.visible) {
      this.shadow.position.set(this.pos.x, best + 0.03, this.pos.z);
      const k = clamp(1 - (this.pos.y - best) / 14, 0.35, 1);
      this.shadow.scale.setScalar(k);
    }
  }

  // --- Screen overlay ------------------------------------------------------------------------

  private buildHud() {
    const make = (name: string, css: Partial<CSSStyleDeclaration>) => {
      const d = document.createElement("div");
      Object.assign(d.style, { position: "fixed", fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", textShadow: "0 2px 4px rgba(0,0,0,0.5)", pointerEvents: "none", userSelect: "none" }, css);
      document.body.appendChild(d);
      this.el[name] = d;
      return d;
    };
    make("stats", { left: "18px", top: "14px", fontSize: "26px", fontWeight: "900", lineHeight: "1.4" });
    make("name", { right: "18px", top: "14px", fontSize: "22px", fontWeight: "900", textAlign: "right" });
    make("toast", { left: "50%", bottom: "60px", transform: "translateX(-50%)", fontSize: "21px", fontWeight: "700", background: "rgba(20,30,50,0.6)", padding: "10px 18px", borderRadius: "14px", maxWidth: "80vw", textAlign: "center", opacity: "0", transition: "opacity 0.3s" });
    make("boss", { left: "50%", top: "16px", transform: "translateX(-50%)", fontSize: "22px", fontWeight: "900", textAlign: "center", display: "none" });
    make("help", { left: "18px", bottom: "14px", fontSize: "14px", opacity: "0.85" });
    this.el.help.textContent = "WASD move · Mouse/Q/E camera · SPACE jump (twice = double jump) · SHIFT dash · F / click punch · X ground pound · Esc pause";
    const panel = (name: string) =>
      make(name, { inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "rgba(20,30,60,0.55)", pointerEvents: "auto", textAlign: "center", cursor: "pointer", zIndex: "10" });
    panel("done").addEventListener("click", () => this.loadLevel(HUB));
    const pause = panel("pause");
    pause.innerHTML = `<div style="font-size:48px;font-weight:900">⏸️ Paused</div>
      <div style="font-size:20px;line-height:1.8;background:rgba(0,0,0,0.25);padding:16px 26px;border-radius:16px">
      🏃 <b>WASD</b> or arrows: move<br>🖱️ <b>Mouse</b> (click to grab it) or <b>Q / E</b>: turn the camera<br>
      ⬆️ <b>SPACE</b>: jump · press again in the air for a <b>double jump</b><br>💨 <b>SHIFT</b>: dash (once per jump)<br>
      👊 <b>F</b> or <b>click</b>: punch enemies and crates<br>💥 <b>X</b> in the air: ground pound (smashes crates!)<br>👕 Pick a <b>skin</b> below! Golden Acorns unlock more<br>
      ❤️ Heal: every 20 seeds heals a heart, and so does smashing a crate<br>🌰 Find 3 Golden Acorns in each world to open new ones</div>
      <div id="sprout-skins" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:720px"></div>
      <div style="font-size:22px;font-weight:900">Click to keep playing</div>
      <div style="display:flex;gap:14px"><div id="sprout-save" style="font-size:20px;font-weight:900;background:#4a7ae8;padding:10px 22px;border-radius:12px;border:3px solid #fff">💾 Save</div>
      <div id="sprout-hub" style="font-size:20px;font-weight:900;background:#3a9a6a;padding:10px 22px;border-radius:12px;border:3px solid #fff">🏡 Back to the Sky Garden</div></div>`;
    pause.addEventListener("click", (e) => {
      const skinEl = (e.target as HTMLElement).closest("[data-skin]") as HTMLElement | null;
      if (skinEl) {
        this.pickSkin(Number(skinEl.dataset.skin));
        return;
      }
      if ((e.target as HTMLElement).id === "sprout-save") {
        this.saveGame();
        return;
      }
      if ((e.target as HTMLElement).id === "sprout-hub") this.loadLevel(HUB);
      this.setPaused(false);
      this.renderer.domElement.requestPointerLock?.();
    });
    panel("title");
  }

  /** Save where you are (world, spot and seeds), plus your acorns and skin. */
  private saveGame(quiet = false) {
    if (!this.started || this.finished) return;
    const at = this.onGround ? this.pos : this.safe;
    this.save.spot = { level: this.level.id, x: at.x, y: at.y + 0.01, z: at.z, seeds: this.seedsGot };
    this.writeSave();
    if (quiet) return;
    const b = this.el.pause.querySelector("#sprout-save") as HTMLDivElement;
    b.textContent = "✅ Saved!";
    setTimeout(() => (b.textContent = "💾 Save"), 1500);
    this.beep(600, 900, 0.15, "triangle", 0.06);
  }

  /** The skin picker in the pause menu. */
  private renderSkins() {
    const box = this.el.pause.querySelector("#sprout-skins") as HTMLDivElement;
    const have = this.totalAcorns(), cur = this.save.skin ?? 0;
    box.innerHTML = `<div style="width:100%;font-size:22px;font-weight:900">👕 Skins</div>` + SKINS.map((sk, i) => {
      const open = have >= sk.need;
      const bg = `#${sk.body.toString(16).padStart(6, "0")}`;
      return `<div data-skin="${i}" style="width:84px;padding:8px 4px;border-radius:14px;cursor:${open ? "pointer" : "default"};background:${open ? bg : "#666"};border:4px solid ${i === cur ? "#fff" : "transparent"};color:#2a2f3a;text-shadow:none;opacity:${open ? 1 : 0.6}">
        <div style="font-size:30px">${open ? sk.emoji : "🔒"}</div><div style="font-size:12px;font-weight:900">${sk.name}</div>${open ? "" : `<div style="font-size:12px">🌰 ${sk.need}</div>`}</div>`;
    }).join("");
  }

  private pickSkin(i: number) {
    const sk = SKINS[i];
    if (!sk) return;
    if (this.totalAcorns() < sk.need) {
      this.toast(`🔒 ${sk.name} unlocks with 🌰 ${sk.need} Golden Acorns. You have ${this.totalAcorns()}.`);
      return;
    }
    this.save.skin = i;
    this.writeSave();
    this.scene.remove(this.hero.root);
    this.hero = buildSprout(sk);
    this.scene.add(this.hero.root);
    this.animateHero(0);
    this.renderSkins();
    this.beep(700, 1200, 0.15, "triangle", 0.06);
  }

  private showTitle() {
    const t = this.el.title;
    t.style.background = "linear-gradient(rgba(74,144,216,0.75), rgba(207,234,244,0.6))";
    t.innerHTML = `<div style="font-size:84px">🌱</div><div style="font-size:60px;font-weight:900;letter-spacing:1px">Sprout's Sky Garden</div>
      <div style="font-size:22px;max-width:620px">Baron Bramble stole the sunshine! Hop across ${LEVELS.length} floating worlds, collect seeds and Golden Acorns, and stomp the Baron to bring the light back.</div>
      <div style="font-size:30px;font-weight:900;background:#ff8a4a;padding:14px 34px;border-radius:20px;border:4px solid #fff">▶️ Click to play</div>`;
    t.style.display = "flex";
    t.addEventListener("click", () => {
      t.style.display = "none";
      this.started = true;
      this.paused = false;
      this.audio = new AudioContext();
      this.renderer.domElement.requestPointerLock?.();
    });
  }

  private toast(msg: string, ms = 3000) {
    this.el.toast.textContent = msg;
    this.el.toast.style.opacity = "1";
    this.toastUntil = this.now + ms / 1000;
  }

  private updateHud() {
    const hearts = "❤️".repeat(Math.max(0, this.hearts)) + "🤍".repeat(Math.max(0, MAX_HEARTS - this.hearts));
    const here = this.level === HUB ? "" : `<br>🌰 ${(this.save.acorns[this.level.id] ?? []).filter(Boolean).length}/3 here`;
    this.el.stats.innerHTML = `${hearts}<br>🌱 ${this.seedsGot}${here}`;
    this.el.name.innerHTML = `${this.level.emoji} ${this.level.name}<br><span style="font-size:18px">🌰 ${this.totalAcorns()} / 15</span>`;
    if (this.now > this.toastUntil) this.el.toast.style.opacity = "0";
    const b = this.baron;
    const fighting = b && b.state !== "sleep";
    this.el.boss.style.display = fighting ? "block" : "none";
    if (fighting) this.el.boss.innerHTML = `👑 BARON BRAMBLE<br>${"💚".repeat(Math.max(0, b!.hp))}${"🖤".repeat(3 - Math.max(0, b!.hp))}`;
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
