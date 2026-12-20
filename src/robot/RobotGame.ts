// Robot Arena: build your own robot from parts in the garage, then battle other robots in the arena.
// Win fights to earn bolts, buy better parts, and beat the giant TITAN-X!

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";
import { SPARK_TEX } from "../dragon/models";
import { BODIES, buildRepairKit, buildRobot, COLORS, MOVES, TOPS, WEAPONS, type BodyId, type MoveId, type RobotBuild, type RobotRig, type TopId, type WeaponId } from "./models";

const SAVE_KEY = "robot-arena-v1";
const VERSION = "Version 1";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function segDist(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const ab = b.clone().sub(a), l2 = ab.lengthSq();
  const t = l2 > 0 ? clamp(c.clone().sub(a).dot(ab) / l2, 0, 1) : 0;
  return a.clone().addScaledVector(ab, t).distanceTo(c);
}

// --- The arena -----------------------------------------------------------------------------------

const R = 38;
const LAVA: Array<[number, number, number]> = [45, 135, 225, 315].map((a) => [Math.cos((a * Math.PI) / 180) * 22, Math.sin((a * Math.PI) / 180) * 22, 5]);
const PADS: Array<[number, number]> = [0, 90, 180, 270].map((a) => [Math.cos((a * Math.PI) / 180) * 24, Math.sin((a * Math.PI) / 180) * 24]);

const GUN = {
  blaster: { rate: 0.2, dmg: 5, speed: 65, range: 16, melee: false },
  rockets: { rate: 1.1, dmg: 18, speed: 32, range: 20, melee: false },
  saw: { rate: 0, dmg: 34, speed: 0, range: 2.4, melee: true },
  hammer: { rate: 0.9, dmg: 24, speed: 0, range: 2.8, melee: true },
  flamer: { rate: 0, dmg: 28, speed: 0, range: 6, melee: true },
} as const;

interface Foe { name: string; build: RobotBuild; lvl: number; boss?: boolean }
interface Round { name: string; emoji: string; foes: Foe[]; reward: number }
const ROUNDS: Round[] = [
  { name: "Rookie Rumble", emoji: "🥉", reward: 40, foes: [{ name: "Bolt-Bot", lvl: 0, build: { body: "light", move: "wheels", weapon: "blaster", top: "antenna", color: 2 } }] },
  { name: "Sawblade Showdown", emoji: "🪚", reward: 50, foes: [{ name: "Chomper", lvl: 0.2, build: { body: "medium", move: "treads", weapon: "saw", top: "horns", color: 5 } }] },
  { name: "Double Trouble", emoji: "✌️", reward: 70, foes: [
    { name: "Zippy", lvl: 0.25, build: { body: "light", move: "hover", weapon: "blaster", top: "propeller", color: 6 } },
    { name: "Bonk", lvl: 0.25, build: { body: "medium", move: "wheels", weapon: "hammer", top: "none", color: 3 } },
  ] },
  { name: "Fire & Rockets", emoji: "🔥", reward: 90, foes: [
    { name: "Scorch", lvl: 0.45, build: { body: "medium", move: "legs", weapon: "flamer", top: "horns", color: 0 } },
    { name: "Boomer", lvl: 0.45, build: { body: "heavy", move: "treads", weapon: "rockets", top: "antenna", color: 7 } },
  ] },
  { name: "Triple Threat", emoji: "⚡", reward: 120, foes: [
    { name: "Buzz", lvl: 0.6, build: { body: "light", move: "hover", weapon: "saw", top: "propeller", color: 4 } },
    { name: "Blasty", lvl: 0.6, build: { body: "medium", move: "legs", weapon: "blaster", top: "antenna", color: 1 } },
    { name: "Smasher", lvl: 0.6, build: { body: "heavy", move: "wheels", weapon: "hammer", top: "crown", color: 5 } },
  ] },
  { name: "TITAN-X", emoji: "👑", reward: 250, foes: [{ name: "TITAN-X", lvl: 0.75, boss: true, build: { body: "heavy", move: "treads", weapon: "rockets", top: "crown", color: 7 } }] },
];

interface Save { bolts: number; owned: string[]; build: RobotBuild; round: number; won: boolean; wins: number }
const freshSave = (): Save => ({ bolts: 0, owned: ["body:medium", "move:wheels", "weapon:blaster", "top:none", "top:antenna"], build: { body: "medium", move: "wheels", weapon: "blaster", top: "antenna", color: 0 }, round: 0, won: false, wins: 0 });

interface Bot {
  build: RobotBuild; rig: RobotRig; name: string; player: boolean; boss: boolean; scale: number; lvl: number;
  pos: THREE.Vector3; vy: number; onGround: boolean; moveYaw: number; aimYaw: number; aimPitch: number;
  hp: number; max: number; speed: number; alive: boolean;
  fireCd: number; swingT: number; firing: boolean; dashT: number; dashCd: number; dashDir: THREE.Vector3; dodgeT: number; dodgeCd: number;
  knock: THREE.Vector3; hurtT: number; lavaT: number; strafe: number; aiT: number; stompCd: number; barrageCd: number; label: HTMLElement; moving: number;
}
interface Shot { o: THREE.Object3D; vel: THREE.Vector3; life: number; owner: Bot; dmg: number; rocket: boolean; lock?: Bot }
interface Spark { s: THREE.Sprite; vel: THREE.Vector3; life: number; max: number; size: number; grav: number }
interface Chunk { m: THREE.Mesh; vel: THREE.Vector3; spin: THREE.Vector3; life: number }
type Mode = "title" | "garage" | "count" | "fight" | "result";

export class RobotGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.2, 1000);
  private sun = new THREE.DirectionalLight(0xffffff, 2.2);
  private save: Save = freshSave();

  private bots: Bot[] = [];
  private me?: Bot;
  private shots: Shot[] = [];
  private chunks: Chunk[] = [];
  private sparks: Spark[] = [];
  private sparkIdx = 0;
  private kit?: THREE.Group;
  private kitT = 10;
  private shock?: { at: THREE.Vector3; r: number; ring: THREE.Mesh; hit: boolean };
  private lavaMeshes: THREE.Mesh[] = [];
  private garageSpin = 0;

  private mode: Mode = "title";
  private roundIdx = 0;
  private countT = 0;
  private paused = false;
  private keys = new Set<string>();
  private mouseFire = false;
  private yaw = Math.PI;
  private pitch = 0.25;
  private camDist = 9;
  private lock?: Bot;
  private now = 0;
  private last = performance.now();
  private ui: Record<string, HTMLElement> = {};
  private tab: "body" | "move" | "weapon" | "top" | "color" = "body";
  private audio?: AudioContext;
  private sawSound = 0;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";
    document.title = "Robot Arena";

    this.loadSave();
    this.buildArena();
    this.buildUi();
    this.bindInput();
    this.resize();
    this.showGarageBot();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pagehide", () => this.writeSave());
    requestAnimationFrame(() => this.frame());
  }

  // --- The arena -----------------------------------------------------------------------------------

  private buildArena() {
    const s = this.scene;
    s.fog = new THREE.Fog(0x1a1a3a, 90, 260);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "varying vec3 vP; void main(){ vec3 c = mix(vec3(0.2,0.15,0.35), vec3(0.04,0.05,0.15), smoothstep(-0.1,0.6,vP.y)); gl_FragColor = vec4(c,1.0); }",
    }));
    s.add(sky);
    this.sun.position.set(30, 60, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -45;
    sc.right = sc.top = 45;
    sc.far = 150;
    s.add(this.sun, new THREE.HemisphereLight(0xc8d8ff, 0x3a2a4a, 0.9), new THREE.AmbientLight(0xffffff, 0.25));

    // The floor, with lines painted on it.
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    const g = c.getContext("2d")!;
    g.fillStyle = "#4a4f5c";
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = "rgba(255,255,255,0.08)";
    g.lineWidth = 3;
    for (let i = 0; i <= 1024; i += 64) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 1024);
      g.moveTo(0, i);
      g.lineTo(1024, i);
      g.stroke();
    }
    g.strokeStyle = "#ffc830";
    g.lineWidth = 14;
    for (const r of [500, 150]) {
      g.beginPath();
      g.arc(512, 512, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = "rgba(255,200,48,0.25)";
    g.font = "bold 120px sans-serif";
    g.textAlign = "center";
    g.fillText("⚙", 512, 555);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 1, 64), new THREE.MeshLambertMaterial({ map: tex }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    // Walls with glowing stripes.
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 1, R + 1, 3, 64, 1, true), toon(0x6a6f7c, { side: THREE.DoubleSide }));
    wall.position.y = 1.5;
    s.add(wall);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(R + 0.9, 0.15, 6, 64), glow(0x3affff));
    stripe.rotation.x = Math.PI / 2;
    stripe.position.y = 2.6;
    s.add(stripe);
    // The crowd in the stands.
    const crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.5, 0.6, 3, 8), new THREE.MeshLambertMaterial(), 480);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < 480; i++) {
      const row = i % 6, a = (i / 480) * Math.PI * 2 * 6 + row;
      const d = R + 5 + row * 2.4;
      m4.makeTranslation(Math.cos(a) * d, 1.5 + row * 1.5, Math.sin(a) * d);
      crowd.setMatrixAt(i, m4);
      crowd.setColorAt(i, col.setHSL(Math.random(), 0.6, 0.6));
    }
    crowd.name = "crowd";
    s.add(crowd);
    for (let row = 0; row < 6; row++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(R + 6.2 + row * 2.4, R + 6.2 + row * 2.4, 0.6, 64, 1, true), toon(0x3a3f4c, { side: THREE.DoubleSide }));
      st.position.y = 0.7 + row * 1.5;
      s.add(st);
    }
    // Light towers.
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4, d = R + 20;
      const t = inked(new THREE.CylinderGeometry(0.6, 0.8, 26, 8), toon(0x5a606a));
      t.position.set(Math.cos(a) * d, 13, Math.sin(a) * d);
      s.add(t);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 1), glow(0xfff8d8));
      lamp.position.set(Math.cos(a) * d, 27, Math.sin(a) * d);
      lamp.lookAt(0, 0, 0);
      s.add(lamp);
    }
    // Lava pools.
    for (const [x, z, r] of LAVA) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.35, 6, 28), toon(0x2a2a30));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(x, 0.1, z);
      s.add(rim);
      const lava = new THREE.Mesh(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ color: 0xff6a1a }));
      lava.rotation.x = -Math.PI / 2;
      lava.position.set(x, 0.05, z);
      s.add(lava);
      this.lavaMeshes.push(lava);
    }
    // Bounce pads.
    for (const [x, z] of PADS) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.3, 24), toon(0x3ac86a, { emissive: 0x1a8a3a, emissiveIntensity: 0.6 }));
      pad.position.set(x, 0.15, z);
      s.add(pad);
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.2, 4), glow(0xd8ffd8));
      arrow.position.set(x, 1.2, z);
      arrow.name = "padArrow";
      s.add(arrow);
    }
    for (let i = 0; i < 600; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.visible = false;
      s.add(sp);
      this.sparks.push({ s: sp, vel: new THREE.Vector3(), life: 0, max: 1, size: 1, grav: 0 });
    }
  }

  // --- Saving ------------------------------------------------------------------------------------

  private loadSave() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Save | null;
      if (d) this.save = { ...freshSave(), ...d, build: { ...freshSave().build, ...d.build } };
    } catch {
      /* start fresh */
    }
  }
  private writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* no saving */
    }
  }
  private owns(kind: string, id: string) {
    return this.save.owned.includes(`${kind}:${id}`);
  }

  // --- Robots ------------------------------------------------------------------------------------

  private makeBot(build: RobotBuild, name: string, player: boolean, at: THREE.Vector3, lvl = 0, boss = false): Bot {
    const rig = buildRobot(build);
    const scale = boss ? 2.1 : 1;
    rig.root.scale.setScalar(scale);
    rig.root.traverse((o) => (o.castShadow = true));
    this.scene.add(rig.root);
    let max = BODIES[build.body].hp + MOVES[build.move].hp;
    if (boss) max = 700;
    else if (!player) max = Math.round(max * (0.8 + lvl * 0.6));
    const label = this.el("div", { position: "fixed", left: "0", top: "0", transform: "translate(-50%,-100%)", textAlign: "center", fontSize: "14px", fontWeight: "900", display: "none", pointerEvents: "none", textShadow: "0 0 3px #000, 0 0 6px #000", width: "120px" });
    const yaw = Math.atan2(-at.x, -at.z);
    const bot: Bot = {
      build, rig, name, player, boss, scale, lvl, pos: at.clone(), vy: 0, onGround: true, moveYaw: yaw, aimYaw: yaw, aimPitch: 0,
      hp: max, max, speed: 9 * BODIES[build.body].speed * MOVES[build.move].speed * (boss ? 0.65 : 1), alive: true,
      fireCd: 1, swingT: 0, firing: false, dashT: 0, dashCd: 0, dashDir: new THREE.Vector3(), dodgeT: 0, dodgeCd: 0,
      knock: new THREE.Vector3(), hurtT: 0, lavaT: 0, strafe: Math.random() < 0.5 ? 1 : -1, aiT: 0, stompCd: 4, barrageCd: 6, label, moving: 0,
    };
    this.bots.push(bot);
    return bot;
  }

  private clearBots() {
    for (const b of this.bots) {
      this.scene.remove(b.rig.root);
      b.label.remove();
    }
    this.bots = [];
    this.me = undefined;
    for (const s of this.shots) this.scene.remove(s.o);
    this.shots = [];
    for (const c of this.chunks) this.scene.remove(c.m);
    this.chunks = [];
    if (this.kit) this.scene.remove(this.kit);
    this.kit = undefined;
    if (this.shock) this.scene.remove(this.shock.ring);
    this.shock = undefined;
    this.lock = undefined;
  }

  private showGarageBot() {
    this.clearBots();
    this.me = this.makeBot(this.save.build, "You", true, new THREE.Vector3(0, 0, 0.001));
  }

  /** Moves a robot. want = which way to drive (length 0 to 1). */
  private drive(b: Bot, want: THREE.Vector3, jump: boolean, dt: number) {
    if (b.dashT > 0) {
      b.dashT -= dt;
      b.pos.addScaledVector(b.dashDir, 26 * dt);
      if (Math.random() < 0.6) this.spark(b.pos.clone().setY(0.8), new THREE.Vector3(0, 1, 0), 0x8affff, 1, 0.3);
    } else b.pos.addScaledVector(want, b.speed * dt);
    if (b.dodgeT > 0) b.dodgeT -= dt;
    b.dashCd -= dt;
    b.dodgeCd -= dt;
    b.moving = want.length();
    if (b.moving > 0.1) b.moveYaw += angleDiff(Math.atan2(want.x, want.z), b.moveYaw) * Math.min(1, dt * 8);
    b.pos.addScaledVector(b.knock, dt);
    b.knock.multiplyScalar(Math.max(0, 1 - dt * 4));
    if (jump && b.onGround) {
      b.vy = b.build.move === "legs" ? 14 : 9.5;
      b.onGround = false;
      if (b.player) this.beep(300, 600, 0.12, "square", 0.03);
    }
    b.vy -= 26 * dt;
    b.pos.y += b.vy * dt;
    if (b.pos.y <= 0) {
      b.pos.y = 0;
      b.vy = 0;
      b.onGround = true;
    }
    // Walls.
    const rad = b.rig.radius * b.scale, flat = Math.hypot(b.pos.x, b.pos.z);
    if (flat > R - rad) {
      b.pos.x *= (R - rad) / flat;
      b.pos.z *= (R - rad) / flat;
    }
    // Bump into other robots.
    for (const o of this.bots) {
      if (o === b || !o.alive) continue;
      const dx = b.pos.x - o.pos.x, dz = b.pos.z - o.pos.z, d = Math.hypot(dx, dz), min = rad + o.rig.radius * o.scale;
      if (d < min && d > 0.001) {
        b.pos.x += (dx / d) * (min - d) * 0.5;
        b.pos.z += (dz / d) * (min - d) * 0.5;
      }
    }
    // Bounce pads launch you into the air.
    for (const [x, z] of PADS) {
      if (b.onGround && Math.hypot(b.pos.x - x, b.pos.z - z) < 2.6) {
        b.vy = 17;
        b.onGround = false;
        this.burst(new THREE.Vector3(x, 0.5, z), 0x8aff8a, 16, 5, 1);
        this.beep(300, 900, 0.25, "sine", 0.06);
      }
    }
    // Lava hurts (unless you hover over it).
    b.lavaT -= dt;
    if (b.pos.y < 0.4 && b.build.move !== "hover") {
      for (const [x, z, r] of LAVA) {
        if (Math.hypot(b.pos.x - x, b.pos.z - z) < r) {
          this.damage(b, 20 * dt, undefined, true);
          if (Math.random() < 0.5) this.spark(b.pos.clone().setY(0.5), new THREE.Vector3((Math.random() - 0.5) * 2, 4, (Math.random() - 0.5) * 2), 0xff6a1a, 1.2, 0.5);
          if (b.player && b.lavaT <= 0) {
            b.lavaT = 2;
            this.toast("🌋 HOT HOT HOT! Get out of the lava!", 1500);
          }
        }
      }
    }
    this.animateBot(b, dt);
  }

  private animateBot(b: Bot, dt: number) {
    const r = b.rig;
    r.root.position.copy(b.pos);
    if (b.build.move === "hover") r.root.position.y += 0.15 + Math.sin(this.now * 3 + b.max) * 0.12;
    r.move.rotation.y = b.moveYaw;
    r.upper.rotation.y = b.aimYaw;
    r.upper.rotation.z = b.dodgeT > 0 ? (1 - b.dodgeT / 0.35) * Math.PI * 2 * Math.sign(b.dashDir.x || 1) : 0;
    const spin = b.moving * b.speed * dt * 2;
    for (const w of r.wheels) w.rotation.x += spin;
    r.legs.forEach((l, i) => (l.rotation.x = Math.sin(this.now * 10 + i * Math.PI) * 0.6 * Math.min(1, b.moving)));
    if (r.prop) r.prop.rotation.y += dt * 25;
    if (r.saw) r.saw.rotation.x += dt * (b.firing ? 40 : 8);
    if (b.build.weapon === "hammer") r.swing.rotation.x = b.swingT > 0 ? (b.swingT > 0.15 ? -0.9 : 1.1) : 0;
    else r.swing.rotation.x = -b.aimPitch * 0.6;
    r.root.visible = b.hurtT <= 0 || Math.floor(b.hurtT * 30) % 2 === 0;
    if (b.hurtT > 0) b.hurtT -= dt;
  }

  // --- Fighting ----------------------------------------------------------------------------------

  private center(b: Bot) {
    return b.pos.clone().setY(b.pos.y + b.rig.height * b.scale * 0.55);
  }

  private aimDir(b: Bot) {
    return new THREE.Vector3(Math.sin(b.aimYaw) * Math.cos(b.aimPitch), Math.sin(b.aimPitch), Math.cos(b.aimYaw) * Math.cos(b.aimPitch));
  }

  /** Shoot, saw, smash or spray, whatever this robot's weapon does. */
  private weapon(b: Bot, dt: number, aimAt?: THREE.Vector3, lock?: Bot) {
    b.fireCd -= dt;
    if (b.swingT > 0) {
      const before = b.swingT;
      b.swingT -= dt;
      if (before > 0.12 && b.swingT <= 0.12) this.hammerHit(b);
    }
    if (!b.firing) return;
    const w = b.build.weapon, gs = GUN[w], boss = b.boss ? 1.3 : 1;
    b.rig.root.updateMatrixWorld(true);
    const muzzle = b.rig.muzzle.getWorldPosition(new THREE.Vector3());
    const dir = aimAt ? aimAt.clone().sub(muzzle).normalize() : this.aimDir(b);
    if (w === "blaster" || w === "rockets") {
      if (b.fireCd > 0) return;
      b.fireCd = gs.rate * (b.player ? 1 : 1.4 - b.lvl * 0.4);
      this.shoot(b, muzzle, dir, gs.dmg * boss, w === "rockets", lock);
      return;
    }
    if (w === "hammer") {
      if (b.fireCd > 0) return;
      b.fireCd = gs.rate;
      b.swingT = 0.35;
      return;
    }
    // Saw and flamethrower hurt everything in front of them.
    const reach = gs.range * b.scale + b.rig.radius * b.scale;
    const fwd = this.aimDir(b).setY(0).normalize();
    for (const o of this.bots) {
      if (o === b || !o.alive) continue;
      const to = this.center(o).sub(muzzle);
      const d = to.length() - o.rig.radius * o.scale;
      const dot = to.setY(0).normalize().dot(fwd);
      if (d < reach && dot > (w === "saw" ? 0.4 : 0.75)) {
        this.damage(o, gs.dmg * boss * dt, b);
        if (w === "saw" && Math.random() < 0.7) this.spark(muzzle.clone(), new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8), 0xffe060, 0.5, 0.3, 15);
      }
    }
    if (w === "flamer") {
      for (let k = 0; k < 3; k++) {
        const v = dir.clone().multiplyScalar(14 + Math.random() * 6).add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3));
        this.spark(muzzle.clone(), v, [0xffe060, 0xff8a2a, 0xff4a1a][k], 0.8 + Math.random() * 0.8, 0.45);
      }
      if (b.player && this.now - this.sawSound > 0.12) {
        this.sawSound = this.now;
        this.beep(140 + Math.random() * 40, 90, 0.12, "sawtooth", 0.025);
      }
    } else if (b.player && this.now - this.sawSound > 0.1) {
      this.sawSound = this.now;
      this.beep(900 + Math.random() * 200, 700, 0.09, "sawtooth", 0.02);
    }
  }

  private hammerHit(b: Bot) {
    const fwd = this.aimDir(b).setY(0).normalize();
    const at = b.pos.clone().addScaledVector(fwd, (GUN.hammer.range + b.rig.radius) * b.scale).setY(0.3);
    this.burst(at, 0xffe080, 20, 8, 1.2);
    this.beep(120, 40, 0.3, "square", 0.08);
    for (const o of this.bots) {
      if (o === b || !o.alive) continue;
      const to = o.pos.clone().sub(b.pos).setY(0), d = to.length() - o.rig.radius * o.scale;
      if (d < (GUN.hammer.range + b.rig.radius) * b.scale + 0.8 && to.normalize().dot(fwd) > 0.3) {
        this.damage(o, GUN.hammer.dmg * (b.boss ? 1.3 : 1), b);
        if (!o.boss) {
          o.knock.copy(to).multiplyScalar(18);
          o.vy = 7;
          o.onGround = false;
        }
      }
    }
  }

  private shoot(b: Bot, from: THREE.Vector3, dir: THREE.Vector3, dmg: number, rocket: boolean, lock?: Bot) {
    const g = new THREE.Group();
    if (rocket) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.8, 8), toon(0xe8e8f0));
      body.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.35, 8), toon(0xff3a3a));
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.55;
      g.add(body, tip);
    } else {
      const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 1.2, 3, 6), glow(b.player ? 0x8affff : 0xff6a8a));
      core.rotation.x = Math.PI / 2;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, color: b.player ? 0x3affff : 0xff3a6a, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.setScalar(1.2);
      g.add(core, sp);
    }
    g.position.copy(from);
    g.lookAt(from.clone().add(dir));
    this.scene.add(g);
    this.shots.push({ o: g, vel: dir.clone().multiplyScalar(rocket ? GUN.rockets.speed : GUN.blaster.speed), life: 2.5, owner: b, dmg, rocket, lock });
    if (b.player || from.distanceTo(this.me?.pos ?? from) < 25) {
      if (rocket) this.beep(200, 500, 0.3, "sawtooth", 0.04);
      else this.beep(b.player ? 1400 : 1000, 400, 0.08, "square", b.player ? 0.03 : 0.015);
    }
  }

  private updateShots(dt: number) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], from = s.o.position.clone();
      s.life -= dt;
      if (s.lock?.alive) {
        const sp = s.vel.length();
        s.vel.lerp(this.center(s.lock).sub(s.o.position).setLength(sp), Math.min(1, dt * (s.rocket ? 3 : 5))).setLength(sp);
        s.o.lookAt(s.o.position.clone().add(s.vel));
      }
      s.o.position.addScaledVector(s.vel, dt);
      if (s.rocket && Math.random() < 0.8) this.spark(s.o.position.clone(), new THREE.Vector3(0, 0.5, 0), Math.random() < 0.5 ? 0xffa030 : 0xc8c8c8, 0.8, 0.4);
      let hit: Bot | undefined;
      for (const o of this.bots) {
        if (o === s.owner || !o.alive) continue;
        if (segDist(from, s.o.position, this.center(o)) < o.rig.radius * o.scale + 0.3) hit = o;
      }
      const p = s.o.position;
      const done = !!hit || s.life <= 0 || p.y < 0 || Math.hypot(p.x, p.z) > R + 0.5;
      if (!done) continue;
      this.scene.remove(s.o);
      this.shots.splice(i, 1);
      if (s.rocket) {
        this.burst(p, 0xff8a2a, 30, 9, 1.5);
        this.burst(p, 0xffe060, 14, 5, 1.1);
        this.beep(120, 30, 0.35, "sawtooth", 0.07);
        for (const o of this.bots) {
          if (!o.alive) continue;
          const d = this.center(o).distanceTo(p) - o.rig.radius * o.scale;
          if (o === hit) this.damage(o, s.dmg, s.owner);
          else if (d < 3.5 && o !== s.owner) this.damage(o, s.dmg * 0.5, s.owner);
        }
      } else {
        this.burst(p, s.owner.player ? 0x8affff : 0xff6a8a, 8, 4, 0.7);
        if (hit) this.damage(hit, s.dmg, s.owner);
      }
    }
  }

  private damage(b: Bot, dmg: number, from?: Bot, lava = false) {
    if (!b.alive || this.mode !== "fight") return;
    if (b.dodgeT > 0 && !lava) return;
    b.hp -= dmg;
    if (dmg >= 1 || Math.random() < 0.15) b.hurtT = 0.12;
    if (b.player && dmg >= 2) this.flashScreen();
    if (b.player && dmg >= 1) this.beep(200, 80, 0.12, "square", 0.04);
    void from;
    if (b.hp <= 0) this.destroy(b);
  }

  /** KABOOM! The robot falls apart. */
  private destroy(b: Bot) {
    b.alive = false;
    b.hp = 0;
    b.rig.root.visible = false;
    b.label.style.display = "none";
    const c = this.center(b), col = COLORS[b.build.color] ?? COLORS[0];
    for (let k = 0; k < (b.boss ? 40 : 16); k++) {
      const sz = (0.3 + Math.random() * 0.6) * b.scale;
      const m = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), toon([col.main, col.accent, 0x5a606a, 0x2a2f3a][k % 4]));
      m.position.copy(c);
      m.castShadow = true;
      this.scene.add(m);
      this.chunks.push({ m, vel: new THREE.Vector3((Math.random() - 0.5) * 16, 6 + Math.random() * 10, (Math.random() - 0.5) * 16), spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10), life: 4 });
    }
    this.burst(c, 0xff8a2a, 50, 12, 2);
    this.burst(c, 0xffe060, 30, 8, 1.5);
    this.beep(150, 30, 0.7, "sawtooth", 0.1);
    if (this.lock === b) this.lock = undefined;
    if (b.player) setTimeout(() => this.endRound(false), 1500);
    else if (this.bots.every((o) => o.player || !o.alive)) setTimeout(() => this.endRound(true), 1500);
    else this.toast(`💥 ${b.name} is destroyed!`, 1500);
  }

  // --- Your robot --------------------------------------------------------------------------------

  private camForward() {
    return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  private controlMe(dt: number) {
    const me = this.me;
    if (!me || !me.alive) return;
    const k = this.keys, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const ix = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const iz = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const want = new THREE.Vector3(fx * iz - fz * ix, 0, fz * iz + fx * ix);
    if (want.lengthSq() > 1) want.normalize();
    const fighting = this.mode === "fight";
    if (!fighting) want.set(0, 0, 0);
    if (fighting && (k.has("ShiftLeft") || k.has("ShiftRight")) && me.dashCd <= 0) {
      me.dashDir.copy(want.lengthSq() > 0 ? want.clone().normalize() : this.aimDir(me).setY(0).normalize());
      me.dashT = 0.22;
      me.dashCd = 1.1;
      this.beep(500, 1200, 0.15, "sine", 0.05);
    }
    // Aim where the camera looks (with a little help).
    const cf = this.camForward();
    const t = this.lockTarget();
    let aimAt = t ? this.center(t) : undefined;
    if (!aimAt) {
      let best = 0.97;
      for (const o of this.bots) {
        if (o.player || !o.alive) continue;
        const to = this.center(o).sub(this.camera.position), d = to.length();
        const dot = to.divideScalar(d).dot(cf);
        if (dot > best && d < 70) {
          best = dot;
          aimAt = this.center(o);
        }
      }
    }
    aimAt ??= this.camera.position.clone().addScaledVector(cf, 60);
    const flat = aimAt.clone().sub(me.pos);
    me.aimYaw = Math.atan2(flat.x, flat.z);
    me.aimPitch = Math.atan2(flat.y - me.rig.height * 0.6, Math.hypot(flat.x, flat.z));
    me.firing = fighting && (k.has("KeyF") || this.mouseFire);
    this.drive(me, want, fighting && k.has("Space"), dt);
    this.weapon(me, dt, me.build.weapon === "blaster" || me.build.weapon === "rockets" ? aimAt : undefined, t);
  }

  private dodge(dir: number) {
    const me = this.me;
    if (!me || !me.alive || me.dodgeCd > 0 || this.mode !== "fight") return;
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    me.dashDir.copy(right).multiplyScalar(dir);
    me.dashT = 0.3;
    me.dodgeT = 0.35;
    me.dodgeCd = 0.9;
    this.beep(400, 1300, 0.2, "sine", 0.05);
  }

  // --- Robot brains ------------------------------------------------------------------------------

  private think(b: Bot, dt: number) {
    const me = this.me;
    if (!me) return;
    const target = me.alive ? me : undefined;
    b.aiT -= dt;
    if (b.aiT <= 0) {
      b.aiT = 1.5 + Math.random() * 2.5;
      b.strafe = -b.strafe;
    }
    const want = new THREE.Vector3();
    b.firing = false;
    if (target && this.mode === "fight") {
      const to = target.pos.clone().sub(b.pos).setY(0), d = to.length();
      const gs = GUN[b.build.weapon], pref = gs.range * b.scale + b.rig.radius * b.scale + target.rig.radius;
      const dirTo = to.clone().normalize(), side = new THREE.Vector3(-dirTo.z, 0, dirTo.x);
      if (d > pref + 1.5) want.add(dirTo);
      else if (d < pref - 3 && !gs.melee) want.addScaledVector(dirTo, -0.7);
      want.addScaledVector(side, b.strafe * (gs.melee ? 0.3 : 0.7));
      // Stay out of lava and away from the walls.
      if (b.build.move !== "hover") for (const [x, z, r] of LAVA) {
        const away = b.pos.clone().sub(new THREE.Vector3(x, 0, z)).setY(0), ad = away.length();
        if (ad < r + 3.5) want.addScaledVector(away.normalize(), 2);
      }
      if (Math.hypot(b.pos.x, b.pos.z) > R - 5) want.addScaledVector(b.pos.clone().setY(0).normalize(), -1.2);
      if (want.lengthSq() > 1) want.normalize();
      // Aim (not perfectly!).
      const err = (1 - b.lvl) * 0.22;
      const tc = this.center(target).addScaledVector(new THREE.Vector3(target.dashDir.x, 0, target.dashDir.z), 0);
      const flat = tc.clone().sub(b.pos);
      const yaw = Math.atan2(flat.x, flat.z) + Math.sin(this.now * 1.7 + b.max) * err;
      b.aimYaw += angleDiff(yaw, b.aimYaw) * Math.min(1, dt * (3 + b.lvl * 4));
      b.aimPitch = Math.atan2(flat.y - b.rig.height * b.scale * 0.6, Math.hypot(flat.x, flat.z));
      const facing = Math.abs(angleDiff(yaw, b.aimYaw)) < 0.25;
      b.firing = facing && d < pref + (gs.melee ? 1.5 : 18);
      if (gs.melee && d < 9 && d > 4 && b.dashCd <= 0 && Math.random() < dt * (0.5 + b.lvl)) {
        b.dashDir.copy(dirTo);
        b.dashT = 0.22;
        b.dashCd = 2.5;
      }
      const jump = Math.random() < dt * 0.25;
      this.drive(b, want, jump, dt);
      const aimAt = gs.melee ? undefined : tc.add(new THREE.Vector3((Math.random() - 0.5) * err * 8, (Math.random() - 0.5) * err * 4, (Math.random() - 0.5) * err * 8));
      this.weapon(b, dt, aimAt);
      if (b.boss) this.bossMoves(b, target, d, dt);
    } else {
      this.drive(b, want, false, dt);
      this.weapon(b, dt);
    }
  }

  /** TITAN-X's special attacks: a stomp shockwave and a rocket barrage. */
  private bossMoves(b: Bot, target: Bot, d: number, dt: number) {
    b.stompCd -= dt;
    b.barrageCd -= dt;
    if (b.stompCd <= 0 && d < 12 && !this.shock) {
      b.stompCd = 5;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.35, 6, 40), glow(0xff4a3a));
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(b.pos).setY(0.3);
      this.scene.add(ring);
      this.shock = { at: b.pos.clone(), r: 1, ring, hit: false };
      b.vy = 8;
      b.onGround = false;
      this.toast("👑 STOMP! Jump over the shockwave!", 1500);
      this.beep(80, 30, 0.6, "sawtooth", 0.12);
    }
    if (b.barrageCd <= 0) {
      b.barrageCd = 7;
      b.rig.root.updateMatrixWorld(true);
      const from = b.rig.muzzle.getWorldPosition(new THREE.Vector3());
      for (let k = 0; k < 6; k++) {
        setTimeout(() => {
          if (!b.alive || this.mode !== "fight") return;
          const to = this.center(target).add(new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8));
          const dir = to.sub(from).normalize();
          dir.y += 0.25;
          this.shoot(b, from.clone().add(new THREE.Vector3(0, 1, 0)), dir.normalize(), 12, true);
        }, k * 150);
      }
      this.toast("👑 ROCKET BARRAGE! Dodge with Q or E!", 1500);
    }
  }

  private updateShock(dt: number) {
    const s = this.shock;
    if (!s) return;
    s.r += dt * 18;
    s.ring.scale.setScalar(s.r);
    (s.ring.material as THREE.MeshBasicMaterial).opacity = 1;
    const me = this.me;
    if (me?.alive && !s.hit) {
      const d = Math.hypot(me.pos.x - s.at.x, me.pos.z - s.at.z);
      if (Math.abs(d - s.r) < 1.2 && me.pos.y < 0.8) {
        s.hit = true;
        this.damage(me, 18);
        me.knock.copy(me.pos.clone().sub(s.at).setY(0).normalize().multiplyScalar(14));
        me.vy = 6;
      }
    }
    if (s.r > 16) {
      this.scene.remove(s.ring);
      this.shock = undefined;
    }
  }

  // --- Lock-on -----------------------------------------------------------------------------------

  private lockTarget() {
    return this.lock?.alive ? this.lock : undefined;
  }

  private toggleLock() {
    const me = this.me;
    if (!me) return;
    const cf = this.camForward().setY(0).normalize();
    const list = this.bots.filter((o) => !o.player && o.alive)
      .map((o) => {
        const to = o.pos.clone().sub(me.pos).setY(0), d = to.length();
        return { o, score: to.divideScalar(d || 1).dot(cf) - d / 60 };
      })
      .sort((a, b) => b.score - a.score);
    if (!list.length) return;
    const at = list.findIndex((x) => x.o === this.lock);
    const next = at < 0 ? list[0] : list[at + 1];
    if (!next) {
      this.lock = undefined;
      this.toast("🎯 Lock off", 1000);
      return;
    }
    this.lock = next.o;
    this.beep(900, 1400, 0.1, "square", 0.04);
    this.toast(`🎯 Locked on: <b>${next.o.name}</b>!`, 1200);
  }

  // --- Rounds ------------------------------------------------------------------------------------

  private startRound(i: number) {
    this.clearBots();
    this.roundIdx = i;
    const r = ROUNDS[i];
    this.me = this.makeBot(this.save.build, "You", true, new THREE.Vector3(0, 0, 26));
    r.foes.forEach((f, k) => {
      const a = Math.PI + (k - (r.foes.length - 1) / 2) * 0.6;
      this.makeBot(f.build, f.name, false, new THREE.Vector3(Math.sin(a) * 26, 0, Math.cos(a) * 26), f.lvl, f.boss);
    });
    this.yaw = 0;
    this.pitch = 0.25;
    this.kitT = 12;
    this.mode = "count";
    this.countT = 3.99;
    this.ui.title.style.display = "none";
    this.ui.garage.style.display = "none";
    this.ui.result.style.display = "none";
    for (const k of ["hud", "aim", "round"]) this.ui[k].style.display = "block";
    this.ui.round.innerHTML = `${r.emoji} Round ${i + 1}: ${r.name}`;
    this.renderer.domElement.requestPointerLock?.();
  }

  private endRound(won: boolean) {
    if (this.mode !== "fight") return;
    this.mode = "result";
    if (document.pointerLockElement) document.exitPointerLock();
    const r = ROUNDS[this.roundIdx];
    const first = this.roundIdx === this.save.round;
    const reward = won ? (first ? r.reward : Math.round(r.reward / 3)) : 10;
    this.save.bolts += reward;
    if (won) {
      this.save.wins++;
      if (first) this.save.round = Math.min(ROUNDS.length, this.save.round + 1);
      if (this.roundIdx === ROUNDS.length - 1) this.save.won = true;
    }
    this.writeSave();
    const box = this.ui.result;
    box.innerHTML = "";
    box.style.display = "flex";
    this.ui.aim.style.display = "none";
    if (won) this.fanfare();
    else this.beep(300, 100, 0.6, "triangle", 0.08);
    const champ = won && this.roundIdx === ROUNDS.length - 1;
    this.el("div", { fontSize: "64px", fontWeight: "900", textShadow: "0 4px 12px #000" }, champ ? "🏆 YOU'RE THE CHAMPION! 🏆" : won ? "🎉 YOU WIN! 🎉" : "💥 Your robot got wrecked!", box);
    this.el("div", { fontSize: "24px", textShadow: "0 2px 4px #000" }, champ ? `You beat TITAN-X! You're the best robot builder ever! +${reward} 🔩 bolts` : won ? `+${reward} 🔩 bolts!` : `Don't give up! +${reward} 🔩 bolts for trying. Try new parts in the garage!`, box);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", box);
    if (won && this.save.round < ROUNDS.length && this.roundIdx < ROUNDS.length - 1) this.button(row, `⚔️ Next fight: ${ROUNDS[this.roundIdx + 1].name}`, () => this.startRound(this.roundIdx + 1), "#e8503a").style.fontSize = "22px";
    if (!won) this.button(row, "🔁 Try again", () => this.startRound(this.roundIdx), "#e8503a").style.fontSize = "22px";
    this.button(row, "🔧 Garage", () => this.openGarage(), "#3a7ae8").style.fontSize = "22px";
  }

  // --- Main loop ---------------------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    if (!this.paused) {
      this.now += dt;
      this.update(dt);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    for (const l of this.lavaMeshes) (l.material as THREE.MeshBasicMaterial).color.setHSL(0.05 + Math.sin(this.now * 2) * 0.02, 1, 0.5 + Math.sin(this.now * 3) * 0.05);
    if (Math.random() < 0.3) {
      const [x, z, r] = LAVA[Math.floor(Math.random() * 4)];
      this.spark(new THREE.Vector3(x + (Math.random() - 0.5) * r, 0.2, z + (Math.random() - 0.5) * r), new THREE.Vector3(0, 2, 0), 0xffa030, 0.8, 0.8);
    }
    this.scene.traverse((o) => o.name === "padArrow" && (o.position.y = 1.2 + Math.sin(this.now * 4) * 0.3));
    if (this.mode === "title" || this.mode === "garage") {
      const me = this.me;
      if (me) {
        this.garageSpin += dt * 0.5;
        me.moveYaw = me.aimYaw = this.garageSpin;
        me.firing = false;
        this.animateBot(me, dt);
        const a = this.mode === "title" ? this.now * 0.15 : 0.6;
        this.camera.position.set(Math.sin(a) * 9, 4.2, Math.cos(a) * 9);
        this.camera.lookAt(this.mode === "garage" ? -2.2 : 0, 1.5, 0);
      }
    } else {
      if (this.mode === "count") {
        const before = Math.ceil(this.countT);
        this.countT -= dt;
        const n = Math.ceil(this.countT);
        if (n !== before) this.beep(n > 0 ? 600 : 1200, n > 0 ? 600 : 1200, 0.2, "square", 0.06);
        this.ui.big.style.display = "block";
        this.ui.big.innerHTML = n > 0 ? `${n}` : "FIGHT!";
        if (this.countT <= 0) {
          this.mode = "fight";
          setTimeout(() => (this.ui.big.style.display = "none"), 600);
        }
      }
      this.controlMe(dt);
      for (const b of this.bots) if (!b.player && b.alive) this.think(b, dt);
      this.updateShots(dt);
      this.updateShock(dt);
      this.updateKit(dt);
      this.placeCamera(dt);
      this.updateHud();
    }
    this.updateChunks(dt);
    this.updateSparks(dt);
  }

  private updateKit(dt: number) {
    if (this.mode !== "fight") return;
    if (!this.kit) {
      this.kitT -= dt;
      if (this.kitT <= 0) {
        this.kit = buildRepairKit();
        this.kit.position.set(0, 1, 0);
        this.scene.add(this.kit);
        this.toast("🔧 A repair kit appeared in the middle!", 1500);
      }
      return;
    }
    this.kit.rotation.y += dt * 2;
    this.kit.position.y = 1 + Math.sin(this.now * 3) * 0.2;
    for (const b of this.bots) {
      if (!b.alive || Math.hypot(b.pos.x, b.pos.z) > b.rig.radius * b.scale + 1 || b.pos.y > 3) continue;
      b.hp = Math.min(b.max, b.hp + Math.round(b.max * 0.35));
      this.burst(this.kit.position, 0x6aff8a, 30, 6, 1);
      this.beep(600, 1200, 0.3, "sine", 0.07);
      if (b.player) this.toast("🔧 Repaired!", 1200);
      this.scene.remove(this.kit);
      this.kit = undefined;
      this.kitT = 15;
      break;
    }
  }

  private placeCamera(dt: number) {
    const me = this.me;
    if (!me) return;
    const target = me.pos.clone().setY(me.pos.y + me.rig.height + 0.8);
    const cam = target.clone().addScaledVector(this.camForward(), -this.camDist);
    cam.y = Math.max(cam.y, 0.5);
    const flat = Math.hypot(cam.x, cam.z);
    if (flat > R + 12) cam.multiplyScalar((R + 12) / flat);
    this.camera.position.lerp(cam, 1 - Math.exp(-dt * 14));
    this.camera.lookAt(target);
  }

  private updateChunks(dt: number) {
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      c.life -= dt;
      c.vel.y -= 22 * dt;
      c.m.position.addScaledVector(c.vel, dt);
      if (c.m.position.y < 0.2) {
        c.m.position.y = 0.2;
        c.vel.y *= -0.4;
        c.vel.x *= 0.7;
        c.vel.z *= 0.7;
      }
      c.m.rotation.x += c.spin.x * dt;
      c.m.rotation.y += c.spin.y * dt;
      if (c.life < 1) c.m.scale.setScalar(Math.max(0.01, c.life));
      if (c.life <= 0) {
        this.scene.remove(c.m);
        this.chunks.splice(i, 1);
      }
    }
  }

  // --- Sparkles ----------------------------------------------------------------------------------

  private spark(at: THREE.Vector3, vel: THREE.Vector3, color: number, size: number, life: number, grav = 0) {
    const s = this.sparks[this.sparkIdx];
    this.sparkIdx = (this.sparkIdx + 1) % this.sparks.length;
    s.s.position.copy(at);
    s.vel.copy(vel);
    s.life = s.max = life;
    s.size = size;
    s.grav = grav;
    (s.s.material as THREE.SpriteMaterial).color.setHex(color);
    s.s.visible = true;
  }

  private burst(at: THREE.Vector3, color: number, n: number, speed: number, size: number) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      this.spark(at, v, color, size * (0.6 + Math.random() * 0.8), 0.4 + Math.random() * 0.5, 8);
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
      s.vel.y -= s.grav * dt;
      s.s.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(Math.max(0, 1 - dt * 2));
      const t = s.life / s.max;
      s.s.scale.setScalar(s.size * (0.4 + t * 0.6));
      (s.s.material as THREE.SpriteMaterial).opacity = t;
    }
  }

  // --- Sounds ------------------------------------------------------------------------------------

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
  private fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, f, 0.25, "triangle", 0.08), i * 120));
  }

  // --- Controls ----------------------------------------------------------------------------------

  private inFight() {
    return this.mode === "count" || this.mode === "fight";
  }

  private bindInput() {
    const cv = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (!this.inFight()) return;
      if (e.code === "KeyP" || e.code === "Escape") this.setPaused(!this.paused);
      if (this.paused || e.repeat) return;
      if (e.code === "KeyQ") this.dodge(1);
      if (e.code === "KeyE") this.dodge(-1);
      if (e.code === "Tab" || e.code === "KeyR" || e.code === "KeyL") this.toggleLock();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouseFire = false;
    });
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("mousedown", (e) => {
      if (!this.inFight() || this.paused) return;
      if (e.button === 1) {
        e.preventDefault();
        this.toggleLock();
        return;
      }
      if (document.pointerLockElement !== cv) cv.requestPointerLock?.();
      else if (e.button === 0) this.mouseFire = true;
    });
    window.addEventListener("mouseup", (e) => e.button === 0 && (this.mouseFire = false));
    cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.camDist = clamp(this.camDist * Math.exp(clamp(e.deltaY, -100, 100) * 0.0012), 4, 22);
    }, { passive: false });
    document.addEventListener("mousemove", (e) => {
      if (this.paused || !this.inFight() || document.pointerLockElement !== cv) return;
      this.yaw -= e.movementX * 0.0025;
      this.pitch = clamp(this.pitch + e.movementY * 0.002, -0.3, 1.1);
    });
    let wasLocked = false;
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === cv;
      if (wasLocked && !locked && this.inFight() && !this.paused) this.setPaused(true);
      wasLocked = locked;
    });
  }

  private setPaused(p: boolean) {
    this.paused = p;
    this.keys.clear();
    this.mouseFire = false;
    const box = this.ui.pause;
    box.style.display = p ? "flex" : "none";
    if (!p) return;
    if (document.pointerLockElement) document.exitPointerLock();
    box.innerHTML = "";
    this.el("div", { fontSize: "48px", fontWeight: "900", textShadow: "0 4px 10px #000" }, "⏸️ Paused", box);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", box);
    this.button(row, "▶️ Keep fighting", () => {
      this.setPaused(false);
      this.renderer.domElement.requestPointerLock?.();
    }, "#3a9a6a").style.fontSize = "22px";
    this.button(row, "🏳️ Give up (garage)", () => {
      this.setPaused(false);
      this.openGarage();
    }, "#c86a3a");
    this.button(row, "🚪 All games", () => (location.search = ""), "#4a7ae8");
  }

  // --- Screens -----------------------------------------------------------------------------------

  private el(tag: string, css: Partial<CSSStyleDeclaration>, html = "", parent: HTMLElement = document.body) {
    const d = document.createElement(tag);
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", userSelect: "none" }, css);
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }

  private button(parent: HTMLElement, html: string, on: () => void, color = "#3a7ae8", disabled = false) {
    const b = this.el("button", {
      padding: "10px 18px", borderRadius: "14px", border: "3px solid #fff", background: disabled ? "#6a6a7a" : color, cursor: disabled ? "default" : "pointer",
      fontWeight: "900", fontSize: "18px", boxShadow: "0 4px 10px rgba(0,0,0,0.3)", opacity: disabled ? "0.7" : "1",
    }, html, parent);
    if (!disabled) b.addEventListener("click", on);
    return b;
  }

  private buildUi() {
    const panel = { position: "fixed", padding: "8px 12px", borderRadius: "14px", background: "rgba(20,25,50,0.65)", fontWeight: "900", fontSize: "19px", textShadow: "0 2px 3px rgba(0,0,0,0.6)", pointerEvents: "none" } as Partial<CSSStyleDeclaration>;
    this.ui.hud = this.el("div", { ...panel, bottom: "16px", left: "16px", width: "300px", display: "none", lineHeight: "1.6" });
    this.ui.round = this.el("div", { ...panel, top: "12px", left: "50%", transform: "translateX(-50%)", fontSize: "20px", display: "none" });
    this.ui.boss = this.el("div", { ...panel, top: "60px", left: "50%", transform: "translateX(-50%)", width: "min(520px, 80vw)", textAlign: "center", display: "none" });
    this.ui.big = this.el("div", { position: "fixed", top: "38%", left: "50%", transform: "translate(-50%,-50%)", fontSize: "120px", fontWeight: "900", display: "none", pointerEvents: "none", textShadow: "0 6px 16px #000", color: "#ffe040" });
    this.ui.toast = this.el("div", { ...panel, top: "24%", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "22px", maxWidth: "80vw", opacity: "0", transition: "opacity 0.3s" });
    this.ui.flash = this.el("div", { position: "fixed", inset: "0", background: "rgba(255,40,40,0.3)", opacity: "0", pointerEvents: "none" });
    this.ui.aim = this.el("div", { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%,-50%)", fontSize: "30px", opacity: "0.8", display: "none", pointerEvents: "none", textShadow: "0 0 4px #000" }, "⊕");
    this.ui.lock = this.el("div", { position: "fixed", left: "0", top: "0", display: "none", pointerEvents: "none", textAlign: "center", color: "#ff4a5a", fontWeight: "900", fontSize: "15px", textShadow: "0 0 4px #000" });
    this.ui.garage = this.el("div", { position: "fixed", top: "0", right: "0", bottom: "0", width: "min(480px, 56vw)", display: "none", flexDirection: "column", gap: "10px", padding: "16px", background: "rgba(20,25,50,0.92)", overflowY: "auto", borderLeft: "4px solid #ffc830" });
    this.ui.result = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "rgba(10,10,30,0.55)", textAlign: "center" });
    this.ui.pause = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "rgba(10,10,30,0.55)" });
    this.ui.title = this.el("div", { position: "fixed", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "linear-gradient(rgba(10,10,40,0.2), rgba(10,10,40,0.7))", textAlign: "center" });
    this.renderTitle();
  }

  private renderTitle() {
    const t = this.ui.title;
    t.innerHTML = "";
    this.el("div", { fontSize: "76px", fontWeight: "900", textShadow: "0 4px 14px rgba(60,200,255,0.8)" }, "🤖 Robot Arena", t);
    this.el("div", { fontSize: "21px", maxWidth: "640px", textShadow: "0 2px 4px #000" }, this.save.wins
      ? `Welcome back! You've won <b>${this.save.wins}</b> fights and have <b>${this.save.bolts}</b> 🔩 bolts.`
      : "Build your own battle robot from parts, then fight other robots in the arena! Win to earn 🔩 bolts, buy cooler parts, and beat the giant <b>TITAN-X</b>!", t);
    this.el("div", { fontSize: "16px", lineHeight: "1.7", background: "rgba(0,0,0,0.45)", padding: "10px 18px", borderRadius: "14px" },
      "🚗 <b>WASD</b> drive · 🖱️ <b>Mouse</b> aim (click to grab it) · 💥 <b>Click</b> or <b>F</b> attack<br><b>Space</b> jump · <b>Shift</b> dash · 🌀 <b>Q/E</b> dodge roll (dodges attacks!) · 🎯 <b>Tab</b> or <b>R</b> lock on · ⏸️ <b>Esc</b> pause", t);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", t);
    this.button(row, "🔧 Build my robot!", () => this.openGarage(), "#e8503a").style.fontSize = "28px";
    this.button(row, "🏠 All games", () => (location.search = ""), "#4a7ae8");
    this.el("div", { fontSize: "14px", opacity: "0.85" }, `🔖 ${VERSION}`, t);
  }

  private openGarage() {
    this.mode = "garage";
    if (document.pointerLockElement) document.exitPointerLock();
    for (const k of ["title", "result", "hud", "aim", "round", "boss", "lock", "big"]) this.ui[k].style.display = "none";
    this.ui.garage.style.display = "flex";
    this.showGarageBot();
    this.renderGarage();
  }

  private renderGarage() {
    const g = this.ui.garage, s = this.save;
    g.innerHTML = "";
    this.el("div", { fontSize: "30px", fontWeight: "900" }, `🔧 Garage · 🔩 ${s.bolts}`, g);
    const b = s.build;
    const hp = BODIES[b.body].hp + MOVES[b.move].hp, spd = BODIES[b.body].speed * MOVES[b.move].speed;
    this.el("div", { fontSize: "16px", lineHeight: "1.6", background: "rgba(255,255,255,0.08)", padding: "8px 12px", borderRadius: "12px" },
      `❤️ Health: <b>${hp}</b> · 💨 Speed: <b>${Math.round(spd * 100)}%</b><br>${WEAPONS[b.weapon].emoji} Weapon: <b>${WEAPONS[b.weapon].name}</b>: ${WEAPONS[b.weapon].what}`, g);
    // Fight buttons.
    const next = Math.min(s.round, ROUNDS.length - 1);
    const fr = this.el("div", { display: "flex", gap: "8px", flexWrap: "wrap" }, "", g);
    this.button(fr, s.won ? "🏆 Fight TITAN-X again" : `⚔️ FIGHT! Round ${next + 1}: ${ROUNDS[next].emoji} ${ROUNDS[next].name}`, () => this.startRound(next), "#e8503a").style.fontSize = "20px";
    if (s.round > 0) {
      const old = this.el("div", { display: "flex", gap: "6px", flexWrap: "wrap", fontSize: "14px", alignItems: "center" }, "Replay: ", g);
      for (let i = 0; i < Math.min(s.round, ROUNDS.length); i++) {
        const btn = this.button(old, `${ROUNDS[i].emoji} ${i + 1}`, () => this.startRound(i), "#6a4ab8");
        btn.style.fontSize = "14px";
        btn.style.padding = "4px 10px";
      }
    }
    // Part tabs.
    const tabs = this.el("div", { display: "flex", gap: "6px", flexWrap: "wrap" }, "", g);
    const names = { body: "🤖 Body", move: "🛞 Moves", weapon: "💥 Weapon", top: "🎩 Topper", color: "🎨 Color" } as const;
    for (const k of Object.keys(names) as Array<keyof typeof names>) {
      const t = this.button(tabs, names[k], () => {
        this.tab = k;
        this.renderGarage();
      }, this.tab === k ? "#ffc830" : "#3a4a7a");
      t.style.fontSize = "15px";
      t.style.padding = "6px 12px";
      if (this.tab === k) t.style.color = "#2a2a10";
    }
    const list = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "8px" }, "", g);
    const part = (kind: string, id: string, label: string, cost: number, what: string, equipped: boolean, equip: () => void) => {
      const owned = this.owns(kind, id) || cost === 0;
      const btn = this.button(list, `${label}<br><small style="font-weight:600">${what}</small><br>${equipped ? "✅ Using" : owned ? "Tap to use" : `🔩 ${cost}`}`, () => {
        if (!owned) {
          s.bolts -= cost;
          s.owned.push(`${kind}:${id}`);
          this.fanfare();
        }
        equip();
        this.writeSave();
        this.showGarageBot();
        this.renderGarage();
      }, equipped ? "#2a8a5a" : "#3a4a7a", !owned && s.bolts < cost);
      btn.style.fontSize = "15px";
      btn.style.textAlign = "left";
      if (equipped) btn.style.outline = "3px solid #ffe040";
    };
    if (this.tab === "body") for (const [id, p] of Object.entries(BODIES)) part("body", id, `${p.emoji} ${p.name}`, p.cost, `${p.what} (❤️ ${p.hp})`, b.body === id, () => (b.body = id as BodyId));
    if (this.tab === "move") for (const [id, p] of Object.entries(MOVES)) part("move", id, `${p.emoji} ${p.name}`, p.cost, p.what, b.move === id, () => (b.move = id as MoveId));
    if (this.tab === "weapon") for (const [id, p] of Object.entries(WEAPONS)) part("weapon", id, `${p.emoji} ${p.name}`, p.cost, p.what, b.weapon === id, () => (b.weapon = id as WeaponId));
    if (this.tab === "top") for (const [id, p] of Object.entries(TOPS)) part("top", id, `${p.emoji} ${p.name}`, p.cost, "Just for looks!", b.top === id, () => (b.top = id as TopId));
    if (this.tab === "color") COLORS.forEach((c, i) => {
      const btn = this.button(list, `${c.name}<br><small>${b.color === i ? "✅ Using" : "Free!"}</small>`, () => {
        b.color = i;
        this.writeSave();
        this.showGarageBot();
        this.renderGarage();
      }, `#${c.main.toString(16).padStart(6, "0")}`);
      btn.style.fontSize = "15px";
      if (b.color === i) btn.style.outline = "3px solid #ffe040";
    });
    this.el("div", { fontSize: "14px", opacity: "0.8", lineHeight: "1.5" }, "💡 Win fights to earn 🔩 bolts. Watch out for 🌋 lava (Hover Jets float over it!) and use the 🟢 bounce pads to fly!", g);
    const bottom = this.el("div", { display: "flex", gap: "8px" }, "", g);
    this.button(bottom, "🏠 Title", () => {
      this.ui.garage.style.display = "none";
      this.mode = "title";
      this.renderTitle();
      this.ui.title.style.display = "flex";
    }, "#6a6a8a");
    this.button(bottom, "🚪 All games", () => (location.search = ""), "#4a7ae8");
  }

  private toastT?: number;
  private toast(msg: string, ms = 3000) {
    this.ui.toast.innerHTML = msg;
    this.ui.toast.style.opacity = "1";
    clearTimeout(this.toastT);
    this.toastT = window.setTimeout(() => (this.ui.toast.style.opacity = "0"), ms);
  }

  private flashT = 0;
  private flashScreen() {
    if (this.now - this.flashT < 0.25) return;
    this.flashT = this.now;
    this.ui.flash.style.transition = "none";
    this.ui.flash.style.opacity = "1";
    requestAnimationFrame(() => {
      this.ui.flash.style.transition = "opacity 0.4s";
      this.ui.flash.style.opacity = "0";
    });
  }

  private bar(v: number, max: number, w: number, c1: string, c2: string) {
    return `<span style="display:inline-block;width:${w}px;height:14px;border-radius:7px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${clamp(v / max, 0, 1) * 100}%;background:linear-gradient(90deg,${c1},${c2})"></span></span>`;
  }

  private updateHud() {
    const me = this.me;
    if (!me) return;
    const w = WEAPONS[me.build.weapon];
    this.ui.hud.innerHTML = `❤️ ${Math.ceil(me.hp)}/${me.max}<br>${this.bar(me.hp, me.max, 270, "#3aff8a", "#c8ff6a")}<br>${w.emoji} ${w.name} · 💨 Dash ${me.dashCd <= 0 ? "✅" : "⏳"} · 🌀 Dodge ${me.dodgeCd <= 0 ? "✅" : "⏳"}`;
    const boss = this.bots.find((b) => b.boss && b.alive);
    if (boss) {
      this.ui.boss.style.display = "block";
      this.ui.boss.innerHTML = `👑 TITAN-X<br>${this.bar(boss.hp, boss.max, 480, "#a040ff", "#ff4060")}`;
    } else this.ui.boss.style.display = "none";
    for (const b of this.bots) {
      if (b.player || !b.alive || b.boss) {
        b.label.style.display = "none";
        continue;
      }
      const v = b.pos.clone().setY(b.pos.y + b.rig.height * b.scale + 0.8).project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) {
        b.label.style.display = "none";
        continue;
      }
      b.label.style.display = "block";
      b.label.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
      b.label.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
      b.label.innerHTML = `${b.name}<br>${this.bar(b.hp, b.max, 100, "#ff4a4a", "#ffa04a")}`;
    }
    const t = this.lockTarget(), el = this.ui.lock;
    if (t) {
      const v = this.center(t).project(this.camera);
      const d = t.pos.distanceTo(me.pos), size = clamp(500 / Math.max(d, 1), 40, 140) * t.scale;
      el.style.display = v.z > 1 ? "none" : "block";
      el.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
      el.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
      el.style.transform = "translate(-50%,-50%)";
      el.innerHTML = `<div style="width:${size}px;height:${size}px;border:4px dashed #ff4a5a;border-radius:50%;transform:rotate(${(this.now * 90) % 360}deg);box-shadow:0 0 10px #ff4a5a"></div>`;
    } else el.style.display = "none";
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
