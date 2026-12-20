// Knockout Heroes: a 3D fighting game. Pick a hero and battle 1-on-1 against the computer or a friend.
// Punch, kick, block, use special moves and fill your meter for a SUPER move. Best of 3 rounds wins!

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { SPARK_TEX } from "../dragon/models";
import { buildFighter, buildShuriken, FIGHTERS, type FighterDef, type FighterRig } from "./models";

const SAVE_KEY = "knockout-heroes-v1";
const VERSION = "Version 1";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const WALL = 11;
const GRAV = 30;

const ATK = {
  punch: { start: 0.07, active: 0.1, end: 0.15, dmg: 6, range: 1.5, kb: 3, stun: 0.28 },
  kick: { start: 0.13, active: 0.12, end: 0.25, dmg: 9, range: 1.95, kb: 5.5, stun: 0.36 },
};
type AtkKind = "punch" | "kick" | "special" | "super";
type State = "idle" | "walk" | "air" | "atk" | "block" | "hit" | "ko" | "frozen";
interface Input { move: number; up: boolean; down: boolean; punch: boolean; kick: boolean; special: boolean; superK: boolean }
const NO_INPUT: Input = { move: 0, up: false, down: false, punch: false, kick: false, special: false, superK: false };

interface F {
  def: FighterDef; rig: FighterRig; side: 0 | 1; cpu: boolean; lvl: number;
  x: number; y: number; vx: number; vy: number; facing: number; hp: number; max: number; meter: number;
  state: State; t: number; atk?: AtkKind; hitDone: boolean; stun: number; combo: number; comboT: number;
  inv: number; wins: number; ai: { t: number; move: number; blockT: number; plan: keyof Input | "" }; landed: boolean; hits: number;
}
interface Proj { o: THREE.Object3D; x: number; y: number; vx: number; vy: number; owner: F; dmg: number; size: number; freeze: number; ground: boolean; pierce: boolean; life: number; spin: boolean; hit: boolean }
interface Spark { s: THREE.Sprite; vel: THREE.Vector3; life: number; max: number; size: number; grav: number }
type Mode = "title" | "select" | "intro" | "fight" | "roundEnd" | "result" | "trailer";
type Game = "arcade" | "cpu" | "2p";

interface Save { wins: number; arcadeBest: number; cleared: boolean }

const STAGES = [
  { name: "Sunset Rooftop", sky: 0xff9a6a, fog: 0xffb88a },
  { name: "Lava Temple", sky: 0x4a1a2a, fog: 0x6a2a2a },
  { name: "Snowy Peak", sky: 0xa8d0f0, fog: 0xd8e8f8 },
];

export class FightGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  private save: Save = { wins: 0, arcadeBest: 0, cleared: false };
  private stages: THREE.Group[] = [];

  private snow?: THREE.Points;

  private f: F[] = [];
  private projs: Proj[] = [];
  private beams: Array<{ m: THREE.Mesh; t: number }> = [];
  private sparks: Spark[] = [];
  private sparkIdx = 0;
  private lineup: FighterRig[] = [];

  private mode: Mode = "title";
  private game: Game = "arcade";
  private picks: Array<{ id: number; alt: number }> = [];
  private picking = 0;
  private diff = 0.5;
  private round = 1;
  private timer = 60;
  private modeT = 0;
  private hitStop = 0;
  private slowMo = 0;
  private shake = 0;
  private superCam?: { f: F; t: number };
  private ladder: number[] = [];
  private ladderIdx = 0;
  private paused = false;
  private trailerT = 0;
  private trailerSeg = -1;
  private keys = new Set<string>();
  private taps = new Set<string>();
  private now = 0;
  private last = performance.now();
  private ui: Record<string, HTMLElement> = {};
  private audio?: AudioContext;
  private beatT = 0;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";
    document.title = "Knockout Heroes";
    try {
      this.save = { ...this.save, ...JSON.parse(localStorage.getItem(SAVE_KEY) ?? "{}") };
    } catch {
      /* fresh */
    }
    this.buildStages();
    this.buildUi();
    this.bindInput();
    this.resize();
    this.setStage(0);
    this.showTitle();
    window.addEventListener("resize", () => this.resize());
    requestAnimationFrame(() => this.frame());
  }

  private writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* no saving */
    }
  }

  // --- Stages ------------------------------------------------------------------------------------

  private buildStages() {
    const s = this.scene;
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(6, 14, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -16;
    sc.right = sc.top = 16;
    s.add(sun, new THREE.HemisphereLight(0xffffff, 0x6a5a6a, 0.9));
    const rand = (() => {
      let seed = 3;
      return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    })();
    // Rooftop.
    const roof = new THREE.Group();
    const floor0 = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 8), toon(0x7a7a88));
    floor0.position.y = -0.5;
    floor0.receiveShadow = true;
    roof.add(floor0);
    for (let x = -14; x <= 14; x += 2) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.2), toon(0x5a5a68));
      post.position.set(x, 0.5, -3.8);
      roof.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(30, 0.15, 0.15), toon(0x5a5a68));
    rail.position.set(0, 1, -3.8);
    roof.add(rail);
    for (let i = 0; i < 40; i++) {
      const w = 3 + rand() * 4, h = 6 + rand() * 22, z = -14 - rand() * 30, x = (rand() - 0.5) * 90;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), toon([0x4a3a5a, 0x5a4a6a, 0x3a3a5a][i % 3]));
      b.position.set(x, h / 2 - 8, z);
      roof.add(b);
      for (let k = 0; k < 6; k++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), glow(rand() < 0.6 ? 0xffe0a0 : 0x6a6a8a));
        win.position.set(x + (rand() - 0.5) * (w - 1), -8 + 2 + rand() * (h - 3), z + w / 2 + 0.01);
        roof.add(win);
      }
    }
    const sunBall = new THREE.Mesh(new THREE.CircleGeometry(8, 32), glow(0xffd06a));
    sunBall.position.set(10, 6, -60);
    roof.add(sunBall);
    // Lava temple.
    const lava = new THREE.Group();
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 8), toon(0x6a5a5a));
    floor1.position.y = -0.5;
    floor1.receiveShadow = true;
    lava.add(floor1);
    const lavaSea = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), glow(0xff5a1a));
    lavaSea.rotation.x = -Math.PI / 2;
    lavaSea.position.set(0, -3, -40);
    lava.add(lavaSea);
    for (const x of [-12, -6, 6, 12]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 9, 10), toon(0x8a7a6a));
      col.position.set(x, 4, -5);
      lava.add(col);
    }
    const volcano = new THREE.Mesh(new THREE.ConeGeometry(30, 34, 24, 1, true), toon(0x3a2a2a));
    volcano.position.set(-10, 10, -80);
    lava.add(volcano);
    const glowTop = new THREE.Mesh(new THREE.CircleGeometry(6, 20), glow(0xffa030));
    glowTop.position.set(-10, 26.5, -80);
    glowTop.rotation.x = -Math.PI / 2;
    lava.add(glowTop);
    // Snowy peak.
    const snow = new THREE.Group();
    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 8), toon(0xf4f8ff));
    floor2.position.y = -0.5;
    floor2.receiveShadow = true;
    snow.add(floor2);
    for (let i = 0; i < 12; i++) {
      const h = 18 + rand() * 25;
      const m = new THREE.Mesh(new THREE.ConeGeometry(10 + rand() * 10, h, 6), toon(0x8a9ab8));
      m.position.set((i - 6) * 14, h / 2 - 6, -45 - rand() * 25);
      snow.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(4, h * 0.3, 6), toon(0xffffff));
      cap.position.set(m.position.x, m.position.y + h * 0.36, m.position.z + 0.5);
      snow.add(cap);
    }
    for (const x of [-9, 9]) {
      const tree = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5, 8), toon(0x2a6a4a));
      tree.position.set(x, 2.5, -4);
      snow.add(tree);
    }
    const sp = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) sp.set([(rand() - 0.5) * 40, rand() * 20, (rand() - 0.5) * 20], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.15 }));
    snow.add(this.snow);
    this.stages = [roof, lava, snow];
    for (const g of this.stages) s.add(g);
    for (let i = 0; i < 500; i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      spr.visible = false;
      s.add(spr);
      this.sparks.push({ s: spr, vel: new THREE.Vector3(), life: 0, max: 1, size: 1, grav: 0 });
    }
  }

  private setStage(i: number) {

    this.stages.forEach((g, k) => (g.visible = k === i));
    this.scene.background = new THREE.Color(STAGES[i].sky);
    this.scene.fog = new THREE.Fog(STAGES[i].fog, 40, 120);
  }

  // --- Fighters ----------------------------------------------------------------------------------

  private makeFighter(id: number, alt: number, side: 0 | 1, cpu: boolean, lvl: number, shadow = false): F {
    let def = FIGHTERS[id];
    if (shadow) def = { ...def, name: `Shadow ${def.name}`, emoji: "👤", hp: 150, colors: [{ skin: 0x4a3a6a, shirt: 0x1a1030, pants: 0x0a0818, glove: 0x8a3aff, extra: 0xc040ff }] };
    const rig = buildFighter(def, shadow ? 0 : alt);
    rig.root.traverse((o) => (o.castShadow = true));
    this.scene.add(rig.root);
    const x = side === 0 ? -4 : 4;
    return {
      def, rig, side, cpu, lvl, x, y: 0, vx: 0, vy: 0, facing: side === 0 ? 1 : -1, hp: def.hp, max: def.hp, meter: 0,
      state: "idle", t: 0, hitDone: false, stun: 0, combo: 0, comboT: 0, inv: 0, wins: 0, ai: { t: 0, move: 0, blockT: 0, plan: "" }, landed: true, hits: 0,
    };
  }

  private clearFighters() {
    for (const f of this.f) this.scene.remove(f.rig.root);
    this.f = [];
    for (const p of this.projs) this.scene.remove(p.o);
    this.projs = [];
    for (const b of this.beams) this.scene.remove(b.m);
    this.beams = [];
  }

  private canAct(f: F) {
    return f.state === "idle" || f.state === "walk" || f.state === "air" || f.state === "block";
  }

  private step(f: F, o: F, inp: Input, dt: number) {
    const d = f.def;
    f.t += dt;
    if (f.inv > 0) f.inv -= dt;
    if (f.comboT > 0) f.comboT -= dt;
    else f.combo = 0;
    const onGround = f.y <= 0.001;
    if (f.state === "ko") {
      f.vx *= Math.max(0, 1 - dt * 3);
    } else if (f.state === "frozen") {
      f.vx = 0;
      if (f.t >= f.stun) this.setState(f, "idle");
    } else if (f.state === "hit") {
      f.vx *= Math.max(0, 1 - dt * 4);
      if (f.t >= f.stun && onGround) this.setState(f, "idle");
    } else if (f.state === "atk") {
      this.stepAttack(f, o, dt);
    } else {
      // Free to move.
      if (inp.down && onGround) {
        this.setState(f, "block");
        f.vx = 0;
      } else {
        if (f.state === "block") this.setState(f, "idle");
        const sp = 5.5 * d.speed;
        if (onGround) f.vx = inp.move * sp;
        else f.vx += (inp.move * sp - f.vx) * Math.min(1, dt * 3);
        if (inp.up && onGround) {
          f.vy = 11.5 * d.jump;
          this.beep(300, 600, 0.1, "square", 0.025);
        }
        if (onGround) this.setState(f, Math.abs(f.vx) > 0.1 ? "walk" : "idle", true);
        else this.setState(f, "air", true);
      }
      if (inp.superK && f.meter >= 100) this.startSuper(f, o);
      else if (inp.special && f.meter >= 25) this.startAtk(f, "special");
      else if (inp.punch) this.startAtk(f, "punch");
      else if (inp.kick) this.startAtk(f, "kick");
      if (this.canAct(f) && f.state !== "air") f.facing = Math.sign(o.x - f.x) || f.facing;
    }
    // Physics.
    f.vy -= GRAV * dt;
    f.y += f.vy * dt;
    if (f.y <= 0) {
      if (!f.landed && f.state === "atk" && f.atk === "special" && f.def.kind === "slam") this.slamLand(f);
      f.y = 0;
      f.vy = 0;
      f.landed = true;
    } else f.landed = false;
    f.x = clamp(f.x + f.vx * dt, -WALL, WALL);
    // Don't walk through each other.
    const minD = 0.9 * (f.def.size + o.def.size) * 0.5 + 0.2;
    const dx = o.x - f.x;
    if (Math.abs(dx) < minD && Math.abs(o.y - f.y) < 1.8 && f.state !== "ko" && o.state !== "ko" && f.inv <= 0 && o.inv <= 0) {
      const push = (minD - Math.abs(dx)) * 0.5 * (Math.sign(dx) || 1);
      f.x = clamp(f.x - push, -WALL, WALL);
      o.x = clamp(o.x + push, -WALL, WALL);
    }
    this.pose(f, dt);
  }

  private setState(f: F, s: State, keep = false) {
    if (keep && f.state === s) return;
    f.state = s;
    f.t = 0;
    f.rig.ice.visible = s === "frozen";
  }

  private startAtk(f: F, kind: AtkKind) {
    this.setState(f, "atk");
    f.atk = kind;
    f.hitDone = false;
    f.hits = 0;
    if (kind === "special") {
      f.meter -= 25;
      const k = f.def.kind;
      if (k === "slam") {
        f.vy = 10;
        f.landed = false;
      }
      if (k === "dash") {
        f.inv = 0.3;
        this.beep(1200, 300, 0.25, "sawtooth", 0.05);
      }
    } else if (f.y <= 0.001) f.vx = 0;
    this.beep(kind === "kick" ? 220 : 320, 120, 0.06, "triangle", 0.03);
  }

  private stepAttack(f: F, o: F, dt: number) {
    const k = f.atk!;
    if (k === "punch" || k === "kick") {
      const a = ATK[k];
      if (f.y <= 0.001) f.vx *= Math.max(0, 1 - dt * 10);
      if (!f.hitDone && f.t >= a.start && f.t <= a.start + a.active && this.inRange(f, o, a.range * f.def.size)) {
        f.hitDone = true;
        this.hit(f, o, a.dmg * f.def.power, a.kb, a.stun, { combo: true });
      }
      if (f.t >= a.start + a.active + a.end) this.setState(f, f.y > 0 ? "air" : "idle");
      return;
    }
    if (k === "special") {
      const kind = f.def.kind, pw = f.def.power;
      if (kind === "throw" || kind === "lasso" || kind === "shuriken") {
        if (!f.hitDone && f.t > 0.15) {
          f.hitDone = true;
          const y = f.y + 1.45 * f.def.size;
          if (kind === "throw") this.addProj(f, y, 13, 0, 10 * pw, 1, 0);
          if (kind === "lasso") this.addProj(f, y, 11, 0, 7 * pw, 1, 1.1);
          if (kind === "shuriken") for (const vy of [-1.8, 0, 1.8]) this.addProj(f, y, 15, vy, 4 * pw, 0.8, 0);
        }
        if (f.t > 0.45) this.setState(f, "idle");
      } else if (kind === "dash") {
        f.vx = f.t < 0.25 ? f.facing * 26 : 0;
        if (Math.random() < 0.8) this.spark(new THREE.Vector3(f.x, f.y + 1.2, 0), new THREE.Vector3(0, 0, 0), f.def.fx, 1.2, 0.3);
        if (!f.hitDone && Math.abs(o.x - f.x) < 1.3 && Math.abs(o.y - f.y) < 1.8) {
          f.hitDone = true;
          this.hit(f, o, 12 * pw, 6, 0.45, {});
        }
        if (f.t > 0.4) this.setState(f, "idle");
      } else if (kind === "slam") {
        f.vx = 0;
        if (f.t > 1.2) this.setState(f, "idle");
      } else if (kind === "reach") {
        const ext = f.t < 0.12 ? f.t / 0.12 : f.t < 0.3 ? 1 : Math.max(0, 1 - (f.t - 0.3) / 0.15);
        f.rig.forearmR.position.y = -0.45 - ext * 4.5;
        if (!f.hitDone && ext > 0.7 && this.inRange(f, o, 6.2)) {
          f.hitDone = true;
          this.hit(f, o, 11 * pw, 7, 0.4, {});
        }
        if (f.t > 0.5) {
          f.rig.forearmR.position.y = -0.45;
          this.setState(f, "idle");
        }
      }
      return;
    }
    // SUPER moves.
    this.stepSuper(f, o, dt);
  }

  private inRange(f: F, o: F, range: number) {
    const dx = (o.x - f.x) * f.facing;
    return dx > -0.3 && dx < range + 0.4 && Math.abs(o.y - f.y) < 1.9 && o.state !== "ko";
  }

  private hit(a: F, o: F, dmg: number, kb: number, stun: number, opts: { combo?: boolean; freeze?: number; launch?: boolean; unblockable?: boolean; chip?: number }) {
    if (o.state === "ko" || o.inv > 0) return;
    const dir = Math.sign(o.x - a.x) || a.facing;
    const at = new THREE.Vector3((a.x + o.x) / 2 + dir * 0.3, o.y + 1.4 * o.def.size, 0.4);
    const blocking = o.state === "block" && Math.sign(a.x - o.x) === o.facing && !opts.unblockable;
    if (blocking) {
      o.hp -= dmg * (opts.chip ?? 0.12);
      o.vx = dir * 4;
      o.meter = Math.min(100, o.meter + 3);
      this.burst(at, 0x8ad8ff, 10, 4, 0.8);
      this.beep(900, 600, 0.06, "square", 0.04);
      this.hitStop = 0.04;
    } else {
      o.hp -= dmg;
      if (opts.combo) {
        a.combo = a.comboT > 0 ? a.combo + 1 : 1;
        a.comboT = 0.7;
        if (a.combo >= 3) {
          kb = 9;
          stun = 0.6;
          opts.launch = true;
          this.popText(`${a.combo} HIT COMBO!`, a.side);
          a.combo = 0;
        }
      }
      if (opts.freeze) {
        this.setState(o, "frozen");
        o.stun = opts.freeze;
        this.burst(at, 0xc8902a, 20, 5, 1);
        this.popText("TIED UP!", a.side);
      } else {
        this.setState(o, "hit");
        o.stun = stun;
        o.vx = dir * kb;
        if (opts.launch) o.vy = 8;
      }
      a.meter = Math.min(100, a.meter + dmg * 1.3);
      o.meter = Math.min(100, o.meter + dmg * 0.6);
      this.burst(at, 0xffe060, 16, 7, 1.2);
      this.burst(at, a.def.fx, 8, 5, 1);
      this.shake = Math.max(this.shake, Math.min(0.4, dmg / 40));
      this.hitStop = dmg > 15 ? 0.12 : 0.06;
      this.beep(dmg > 8 ? 110 : 160, 50, 0.15, "square", 0.08);
    }
    if (o.hp <= 0) this.ko(o, a);
  }

  private ko(o: F, a: F) {
    o.hp = 0;
    this.setState(o, "ko");
    o.vx = (Math.sign(o.x - a.x) || 1) * 7;
    o.vy = 7;
    this.shake = 0.6;
    this.burst(new THREE.Vector3(o.x, o.y + 1.4, 0.4), 0xffffff, 40, 10, 1.6);
    if (this.mode === "fight") this.endRound(a, false);
  }

  private addProj(f: F, y: number, speed: number, vy: number, dmg: number, size: number, freeze: number, opts: { ground?: boolean; pierce?: boolean } = {}) {
    let o: THREE.Object3D;
    const k = f.def.kind;
    if (opts.ground) {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const rock = new THREE.Mesh(new THREE.ConeGeometry(0.4 + i * 0.1, 1.2 + i * 0.4, 5), toon(0x8a6a4a));
        rock.position.set((i - 1) * -0.4 * f.facing, 0.5 + i * 0.15, 0);
        g.add(rock);
      }
      o = g;
    } else if (k === "shuriken") o = buildShuriken(f.def.fx);
    else {
      const g = new THREE.Group();
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, color: f.def.fx, blending: THREE.AdditiveBlending, depthWrite: false }));
      spr.scale.setScalar(1.6);
      g.add(spr);
      if (k === "lasso") {
        // A spinning rope loop.
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 6, 18), toon(0xc8902a));
        loop.rotation.y = Math.PI / 2;
        g.add(loop);
        spr.scale.setScalar(0.8);
      } else {
        // A baseball with red stitches.
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), toon(0xffffff)));
        const seam = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 4, 16), toon(0xe83a3a));
        seam.rotation.x = 0.6;
        g.add(seam);
        spr.scale.setScalar(0.9);
      }
      o = g;
    }
    o.scale.setScalar(size);
    o.position.set(f.x + f.facing * 0.9, y, 0.3);
    this.scene.add(o);
    this.projs.push({ o, x: o.position.x, y, vx: f.facing * speed, vy, owner: f, dmg, size, freeze, ground: !!opts.ground, pierce: !!opts.pierce, life: 3, spin: k === "shuriken", hit: false });
    this.beep(k === "lasso" ? 500 : 900, k === "lasso" ? 300 : 400, 0.18, "triangle", 0.05);
  }

  private slamLand(f: F) {
    this.shake = 0.35;
    this.burst(new THREE.Vector3(f.x, 0.2, 0.3), 0xc8a070, 30, 8, 1.2);
    this.beep(80, 30, 0.4, "sawtooth", 0.1);
    const save = f.facing;
    for (const dir of [-1, 1]) {
      f.facing = dir;
      this.addProj(f, 0, 10, 0, 12 * f.def.power, 1, 0, { ground: true });
    }
    f.facing = save;
  }

  private updateProjs(dt: number) {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.o.position.set(p.x, p.y, 0.3);
      if (p.spin) p.o.rotation.z += dt * 20;
      else p.o.rotation.x += dt * 12;
      if (p.ground) {
        if (Math.random() < 0.5) this.spark(new THREE.Vector3(p.x, 0.3, 0.3), new THREE.Vector3(0, 3, 0), 0xc8a070, 1, 0.4, 8);
      } else if (Math.random() < 0.6) this.spark(p.o.position.clone(), new THREE.Vector3(-p.vx * 0.05, 0.5, 0), p.owner.def.fx, 0.7 * p.size, 0.3);
      let gone = p.life <= 0 || Math.abs(p.x) > WALL + 4;
      const o = this.f.find((x) => x !== p.owner);
      if (!gone && o && !p.hit && o.state !== "ko") {
        const h = 2.4 * o.def.size;
        const touch = Math.abs(p.x - o.x) < 0.5 * p.size + 0.45 && p.y > o.y - 0.4 && p.y < o.y + h;
        if (touch && (!p.ground || o.y < 0.4)) {
          this.hit(p.owner, o, p.dmg, 4 + p.size, 0.4, { freeze: p.freeze || undefined, chip: p.size > 1.5 ? 0.3 : 0.12 });
          p.hit = true;
          if (!p.pierce) gone = true;
        }
      }
      // Projectiles that bump into each other cancel out.
      if (!gone) for (const q of this.projs) {
        if (q === p || q.owner === p.owner || p.ground || q.ground) continue;
        if (Math.abs(q.x - p.x) < 0.6 * (p.size + q.size) && Math.abs(q.y - p.y) < 0.8) {
          if (p.size <= q.size) gone = true;
          this.burst(p.o.position, 0xffffff, 12, 5, 0.9);
        }
      }
      if (gone) {
        this.burst(p.o.position, p.owner.def.fx, 10, 4, 0.8);
        this.scene.remove(p.o);
        this.projs.splice(i, 1);
      }
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t -= dt;
      b.m.scale.y = b.m.scale.z = Math.max(0.01, b.t / 0.6);
      if (b.t <= 0) {
        this.scene.remove(b.m);
        this.beams.splice(i, 1);
      }
    }
  }

  // --- SUPER moves -------------------------------------------------------------------------------

  private startSuper(f: F, o: F) {
    f.meter = 0;
    this.setState(f, "atk");
    f.atk = "super";
    f.hitDone = false;
    f.hits = 0;
    f.vx = 0;
    this.superCam = { f, t: 0.9 };
    this.ui.superFlash.style.opacity = "1";
    this.ui.superFlash.innerHTML = `<div style="font-size:30px">${f.def.emoji} ${f.def.name}</div><div style="font-size:72px">${f.def.superName}!</div>`;
    setTimeout(() => (this.ui.superFlash.style.opacity = "0"), 1100);
    this.burst(new THREE.Vector3(f.x, f.y + 1.4, 0.4), f.def.fx, 60, 8, 1.6);
    this.beep(200, 1600, 0.8, "sawtooth", 0.08);
    this.speak(f.def.superName.toLowerCase());
    void o;
  }

  private stepSuper(f: F, o: F, dt: number) {
    const t = f.t, pw = f.def.power;
    if (t < 0.9) {
      if (Math.random() < 0.8) this.spark(new THREE.Vector3(f.x + (Math.random() - 0.5) * 2, f.y + Math.random() * 2.5, 0.4), new THREE.Vector3(0, 3, 0), f.def.fx, 1, 0.5);
      return;
    }
    const k = f.def.kind;
    if (k === "throw" || k === "lasso" || k === "shuriken") {
      if (!f.hitDone) {
        f.hitDone = true;
        const y = f.y + 1.4 * f.def.size;
        if (k === "throw") this.addProj(f, y, 15, 0, 26 * pw, 3, 0, { pierce: true });
        if (k === "lasso") this.addProj(f, y, 12, 0, 18 * pw, 2.6, 2.2, { pierce: true });
        if (k === "shuriken") this.addProj(f, y, 17, 0, 24 * pw, 3, 0, { pierce: true });
      }
      if (t > 1.4) this.setState(f, "idle");
    } else if (k === "dash") {
      // Zap next to them and hit 6 times!
      if (f.hits < 6 && t > 0.9 + f.hits * 0.15) {
        f.x = clamp(o.x - (f.hits % 2 ? -1 : 1) * 1.3, -WALL, WALL);
        f.facing = Math.sign(o.x - f.x) || 1;
        f.y = o.y;
        f.hits++;
        this.burst(new THREE.Vector3(f.x, f.y + 1.3, 0.4), f.def.fx, 20, 8, 1.2);
        if (o.state !== "ko") this.hit(f, o, 4.5 * pw, f.hits === 6 ? 9 : 1, 0.3, { chip: 0.3, launch: f.hits === 6 });
      }
      if (t > 1.9) this.setState(f, "idle");
    } else if (k === "slam") {
      this.shake = Math.max(this.shake, 0.5);
      if (Math.random() < 0.8) this.spark(new THREE.Vector3((Math.random() - 0.5) * 24, 0.2, 0.3), new THREE.Vector3(0, 6, 0), 0xc8a070, 1.4, 0.5, 12);
      if (!f.hitDone && t > 1.3) {
        f.hitDone = true;
        if (o.y < 0.5) this.hit(f, o, 26 * pw, 6, 0.8, { unblockable: true, launch: true });
        this.beep(60, 25, 0.8, "sawtooth", 0.12);
      }
      if (t > 1.8) this.setState(f, "idle");
    } else if (k === "reach") {
      if (!f.hitDone) {
        f.hitDone = true;
        const len = 26;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, len, 16), glow(0x8affff, 0.85));
        m.rotation.z = Math.PI / 2;
        m.position.set(f.x + f.facing * (len / 2 + 0.8), f.y + 1.45, 0.3);
        this.scene.add(m);
        this.beams.push({ m, t: 0.6 });
        this.beep(800, 200, 0.6, "sawtooth", 0.08);
        if ((o.x - f.x) * f.facing > 0 && Math.abs(o.y - f.y) < 2.2) this.hit(f, o, 26 * pw, 9, 0.7, { chip: 0.3, launch: true });
      }
      if (t > 1.5) this.setState(f, "idle");
    }
    void dt;
  }

  // --- Animation ---------------------------------------------------------------------------------

  private pose(f: F, dt: number) {
    const r = f.rig, s = f.state, t = this.now;
    const target = { armR: [-1.0, 0, 0.2], armL: [-1.2, 0, -0.2], legR: [0.1, 0, 0], legL: [-0.1, 0, 0], torsoX: 0, torsoY: 0.3, bodyY: 1.05, bodyX: 0 };
    target.bodyY += Math.sin(t * 6) * 0.03;
    if (s === "walk") {
      const w = Math.sin(t * 12);
      target.legR = [w * 0.6, 0, 0];
      target.legL = [-w * 0.6, 0, 0];
    } else if (s === "air") {
      target.legR = [-1.0, 0, 0];
      target.legL = [0.3, 0, 0];
      target.armL = [-2.2, 0, -0.3];
    } else if (s === "block") {
      target.armR = [-1.7, 0, 0.7];
      target.armL = [-1.7, 0, -0.7];
      target.bodyY = 0.85;
      target.legR = [-0.5, 0, 0];
      target.legL = [0.4, 0, 0];
    } else if (s === "hit") {
      target.torsoX = -0.5;
      target.armR = [0.4, 0, 0.8];
      target.armL = [0.4, 0, -0.8];
    } else if (s === "ko") {
      target.bodyX = -Math.min(1, f.t * 2) * Math.PI / 2;
      target.bodyY = 1.05 - Math.min(1, f.t * 2) * 0.75;
      target.armR = [-2.5, 0, 0.5];
      target.armL = [-2.5, 0, -0.5];
    } else if (s === "atk") {
      const k = f.atk;
      if (k === "punch") {
        const out = f.t > ATK.punch.start && f.t < ATK.punch.start + ATK.punch.active + 0.06;
        target.armR = out ? [-1.57, 0, 0] : [-0.8, 0, 0.3];
        target.torsoY = out ? -0.4 : 0.5;
      } else if (k === "kick") {
        const out = f.t > ATK.kick.start && f.t < ATK.kick.start + ATK.kick.active + 0.08;
        target.legR = out ? [-1.6, 0, 0] : [-0.5, 0, 0];
        target.torsoX = out ? -0.35 : 0;
        target.armL = [-0.6, 0, -0.8];
      } else if (k === "special") {
        const kind = f.def.kind;
        if (kind === "reach") target.armR = [-1.57, 0, 0];
        else if (kind === "dash") {
          target.torsoX = 0.6;
          target.armR = [0.8, 0, 0.3];
          target.armL = [0.8, 0, -0.3];
        } else if (kind === "slam") {
          target.armR = [-3, 0, 0.3];
          target.armL = [-3, 0, -0.3];
        } else {
          target.armR = [-1.57, 0, 0];
          target.armL = [-1.57, 0, 0];
          target.torsoY = 0;
        }
      } else {
        target.armR = f.t < 0.9 ? [-2.8, 0, 0.6] : [-1.57, 0, 0];
        target.armL = f.t < 0.9 ? [-2.8, 0, -0.6] : [-1.57, 0, 0];
        target.torsoY = 0;
      }
    }
    if (s === "frozen") return;
    const k = Math.min(1, dt * 22);
    const lerpJ = (o: THREE.Object3D, v: number[]) => {
      o.rotation.x += (v[0] - o.rotation.x) * k;
      o.rotation.y += (v[1] - o.rotation.y) * k;
      o.rotation.z += (v[2] - o.rotation.z) * k;
    };
    lerpJ(r.armR, target.armR);
    lerpJ(r.armL, target.armL);
    lerpJ(r.legR, target.legR);
    lerpJ(r.legL, target.legL);
    r.torso.rotation.x += (target.torsoX - r.torso.rotation.x) * k;
    r.torso.rotation.y += (target.torsoY - r.torso.rotation.y) * k;
    r.body.position.y += (target.bodyY - r.body.position.y) * k;
    r.body.rotation.x += (target.bodyX - r.body.rotation.x) * k;
    r.root.position.set(f.x, f.y, 0);
    const want = f.facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    r.root.rotation.y += (want - r.root.rotation.y) * Math.min(1, dt * 15);
  }

  // --- The computer player -----------------------------------------------------------------------

  private think(f: F, o: F, dt: number): Input {
    const inp: Input = { ...NO_INPUT };
    if (!this.canAct(f) || o.state === "ko") return inp;
    const ai = f.ai, dist = Math.abs(o.x - f.x), dir = Math.sign(o.x - f.x) || 1, lvl = f.lvl;
    ai.t -= dt;
    // Danger! Block or jump.
    const danger = (o.state === "atk" && o.t < 0.25 && dist < 3) || this.projs.some((p) => p.owner === o && Math.sign(p.vx) === dir * -1 && Math.abs(p.x - f.x) < 5);
    if (ai.blockT > 0) {
      ai.blockT -= dt;
      inp.down = true;
      return inp;
    }
    if (danger && ai.plan !== "down" && Math.random() < (0.2 + lvl * 0.6) * dt * 12) {
      const proj = this.projs.some((p) => p.owner === o && Math.abs(p.x - f.x) < 5);
      if (proj && Math.random() < 0.4) inp.up = true;
      else ai.blockT = 0.35 + Math.random() * 0.2;
      ai.plan = "down";
      return inp;
    }
    if (ai.t <= 0) {
      ai.t = 0.55 - lvl * 0.35 + Math.random() * 0.25;
      ai.plan = "";
      const ranged = f.def.kind === "throw" || f.def.kind === "lasso" || f.def.kind === "shuriken";
      const r = Math.random();
      if (f.meter >= 100 && r < 0.5 + lvl * 0.3 && (dist < 9 || ranged || f.def.kind === "slam")) ai.plan = "superK";
      else if (dist > 2.4) {
        if (f.meter >= 25 && ((ranged && r < 0.45) || (f.def.kind === "reach" && dist < 6 && r < 0.5) || (f.def.kind === "dash" && dist < 9 && r < 0.4) || (f.def.kind === "slam" && dist < 8 && r < 0.3))) ai.plan = "special";
        else {
          ai.move = dir;
          if (Math.random() < 0.12) ai.plan = "up";
        }
      } else {
        ai.move = 0;
        if (r < 0.42) ai.plan = "punch";
        else if (r < 0.72) ai.plan = "kick";
        else if (r < 0.84) ai.move = -dir;
        else if (r < 0.92) ai.blockT = 0.4;
        else ai.plan = "up";
      }
    }
    if (ai.plan === "punch" || ai.plan === "kick" || ai.plan === "special" || ai.plan === "superK" || ai.plan === "up") {
      inp[ai.plan] = true;
      ai.plan = "";
    }
    inp.move = dist > 1.6 || ai.move < 0 ? ai.move : 0;
    return inp;
  }

  private humanInput(side: 0 | 1): Input {
    const k = this.keys, tp = this.taps, solo = this.game !== "2p";
    const any = (set: Set<string>, codes: string[]) => codes.some((c) => set.has(c));
    if (side === 0) {
      const L = ["KeyA", ...(solo ? ["ArrowLeft"] : [])], Rt = ["KeyD", ...(solo ? ["ArrowRight"] : [])];
      return {
        move: (any(k, Rt) ? 1 : 0) - (any(k, L) ? 1 : 0),
        up: any(tp, ["KeyW", "Space", ...(solo ? ["ArrowUp"] : [])]),
        down: any(k, ["KeyS", ...(solo ? ["ArrowDown"] : [])]),
        punch: any(tp, ["KeyJ", "Mouse0"]), kick: any(tp, ["KeyK", "Mouse2"]), special: any(tp, ["KeyL"]), superK: any(tp, ["KeyI", "KeyU"]),
      };
    }
    return {
      move: (k.has("ArrowRight") ? 1 : 0) - (k.has("ArrowLeft") ? 1 : 0),
      up: tp.has("ArrowUp"), down: k.has("ArrowDown"),
      punch: any(tp, ["Comma", "Numpad1"]), kick: any(tp, ["Period", "Numpad2"]), special: any(tp, ["Slash", "Numpad3"]), superK: any(tp, ["Enter", "NumpadEnter", "Numpad0"]),
    };
  }

  // --- Matches and rounds ------------------------------------------------------------------------

  private startMatch(p1: { id: number; alt: number }, p2: { id: number; alt: number }, lvl: number, stage: number, shadow = false) {
    this.clearFighters();
    this.setStage(stage);
    this.f = [this.makeFighter(p1.id, p1.alt, 0, false, 0), this.makeFighter(p2.id, p2.alt, 1, this.game !== "2p", lvl, shadow)];
    this.round = 1;
    this.startRound();
    for (const k of ["title", "select", "result"]) this.ui[k].style.display = "none";
    this.ui.hud.style.display = "block";
  }

  private startRound() {
    for (const p of this.projs) this.scene.remove(p.o);
    this.projs = [];
    this.f.forEach((f, i) => {
      f.x = i === 0 ? -4 : 4;
      f.y = 0;
      f.vx = f.vy = 0;
      f.hp = f.max;
      f.facing = i === 0 ? 1 : -1;
      f.rig.forearmR.position.y = -0.45;
      this.setState(f, "idle");
      f.rig.body.rotation.x = 0;
    });
    this.timer = 60;
    this.mode = "intro";
    this.modeT = 0;
    this.big(`ROUND ${this.round}`);
    this.speak(`round ${this.round}`);
  }

  private endRound(winner: F | undefined, timeUp: boolean) {
    this.mode = "roundEnd";
    this.modeT = 0;
    this.slowMo = 1.2;
    if (winner) winner.wins++;
    this.big(timeUp ? "TIME!" : "K.O.!");
    this.speak(timeUp ? "time" : "knockout");
    this.beep(150, 40, 0.8, "sawtooth", 0.1);
  }

  private afterRound() {
    const [a, b] = this.f;
    if (a.wins >= 2 || b.wins >= 2) {
      this.showResult(a.wins >= 2 ? a : b);
      return;
    }
    this.round++;
    this.startRound();
  }

  private showResult(w: F) {
    this.mode = "result";
    this.ui.hud.style.display = "none";
    this.ui.big.style.display = "none";
    const youWon = w.side === 0;
    const box = this.ui.result;
    box.innerHTML = "";
    box.style.display = "flex";
    if (this.game !== "2p" && youWon) {
      this.save.wins++;
      this.writeSave();
    }
    const winnerName = this.game === "2p" ? `PLAYER ${w.side + 1} WINS!` : youWon ? "YOU WIN!" : "YOU LOSE...";
    this.el("div", { fontSize: "34px", fontWeight: "900" }, `${w.def.emoji} ${w.def.name}`, box);
    this.el("div", { fontSize: "76px", fontWeight: "900", textShadow: "0 4px 14px #000", color: youWon || this.game === "2p" ? "#ffe040" : "#ff8a8a" }, winnerName, box);
    this.speak(this.game === "2p" ? `player ${w.side + 1} wins` : youWon ? "you win" : "you lose");
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", box);
    if (this.game === "arcade") {
      if (youWon) {
        this.ladderIdx++;
        this.save.arcadeBest = Math.max(this.save.arcadeBest, this.ladderIdx);
        if (this.ladderIdx >= this.ladder.length + 1) {
          this.save.cleared = true;
          this.writeSave();
          this.el("div", { fontSize: "28px" }, "🏆 You beat Arcade mode! You're the ultimate Knockout Hero! 🏆", box);
          this.fanfare();
        } else {
          this.writeSave();
          const boss = this.ladderIdx === this.ladder.length;
          this.el("div", { fontSize: "22px" }, boss ? "👤 Your SHADOW is waiting for you... FINAL BATTLE!" : `Next opponent: ${FIGHTERS[this.ladder[this.ladderIdx]].emoji} ${FIGHTERS[this.ladder[this.ladderIdx]].name} (${this.ladderIdx + 1}/${this.ladder.length + 1})`, box);
          this.button(row, boss ? "👤 FINAL BATTLE!" : "⚔️ Next fight!", () => this.arcadeFight(), "#e8503a").style.fontSize = "24px";
        }
      } else this.button(row, "🔁 Try again", () => this.arcadeFight(), "#e8503a").style.fontSize = "24px";
    } else this.button(row, "🔁 Rematch", () => this.startMatch(this.picks[0], this.picks[1], this.diff, Math.floor(Math.random() * 3)), "#e8503a").style.fontSize = "24px";
    this.button(row, "👥 Pick fighters", () => this.openSelect(this.game), "#3a7ae8");
    this.button(row, "🏠 Title", () => this.showTitle(), "#6a6a8a");
  }

  private arcadeFight() {
    const boss = this.ladderIdx >= this.ladder.length;
    const id = boss ? this.picks[0].id : this.ladder[this.ladderIdx];
    const lvl = boss ? 0.85 : 0.15 + (this.ladderIdx / this.ladder.length) * 0.6;
    this.startMatch(this.picks[0], { id, alt: 0 }, lvl, boss ? 1 : this.ladderIdx % 3, boss);
  }

  // --- Main loop ---------------------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    let dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    if (this.paused) {
      this.taps.clear();
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.slowMo > 0) {
      this.slowMo -= dt;
      dt *= 0.3;
    }
    this.now += dt;
    this.update(dt);
    this.taps.clear();
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    if (this.snow?.parent?.visible) {
      const p = this.snow.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - dt * 2;
        if (y < 0) y = 20;
        p.setY(i, y);
      }
      p.needsUpdate = true;
    }
    if (this.mode === "trailer") this.updateTrailer(dt);
    if (this.mode === "title" || this.mode === "select") {
      const a = this.now * 0.2;
      this.camera.position.set(Math.sin(a) * 3, 2.6, 10);
      this.camera.lookAt(0, 1.4, 0);
      for (const f of this.f) this.pose(f, dt);
      this.updateSparks(dt);
      return;
    }
    if (this.f.length === 2) {
      if (this.hitStop > 0) this.hitStop -= dt;
      else if (this.superCam && this.superCam.t > 0) {
        this.superCam.t -= dt;
        const sf = this.superCam.f;
        this.stepAttack(sf, this.f[1 - sf.side], dt);
        sf.t += dt;
        this.pose(sf, dt);
        this.pose(this.f[1 - sf.side], dt);
      } else {
        const fighting = this.mode === "fight" || this.mode === "trailer";
        const inputs = this.f.map((f, i) => (!fighting ? NO_INPUT : f.cpu ? this.think(f, this.f[1 - i], dt) : this.humanInput(f.side)));
        this.f.forEach((f, i) => this.step(f, this.f[1 - i], inputs[i], dt));
        this.updateProjs(dt);
      }
      if (this.mode === "intro") {
        this.modeT += dt;
        if (this.modeT > 1.3 && this.ui.big.innerHTML.startsWith("ROUND")) {
          this.big("FIGHT!");
          this.speak("fight");
          this.beep(600, 1200, 0.3, "square", 0.07);
        }
        if (this.modeT > 2) {
          this.mode = "fight";
          this.ui.big.style.display = "none";
        }
      } else if (this.mode === "fight") {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.timer = 0;
          const [a, b] = this.f;
          this.endRound(a.hp === b.hp ? undefined : a.hp > b.hp ? a : b, true);
        }
      } else if (this.mode === "roundEnd") {
        this.modeT += dt;
        if (this.modeT > 1.0) {
          const w = this.f.find((x) => x.state !== "ko" && x.hp > 0);
          if (w && w.state !== "atk") w.rig.armR.rotation.x = -3;
        }
        if (this.modeT > 1.4) this.afterRound();
      }
      this.placeCamera(dt);
      if (this.mode !== "trailer") this.updateHud();
    }
    this.updateSparks(dt);
  }

  private placeCamera(dt: number) {
    const [a, b] = this.f;
    let mid = (a.x + b.x) / 2, dist = clamp(8 + Math.abs(a.x - b.x) * 0.55, 9, 15), y = 2.6, look = 1.5;
    if (this.superCam && this.superCam.t > 0) {
      mid = this.superCam.f.x;
      dist = 5;
      y = 2;
      look = 1.6;
    }
    const want = new THREE.Vector3(mid, y + Math.max(a.y, b.y) * 0.3, dist);
    this.camera.position.lerp(want, 1 - Math.exp(-dt * 6));
    if (this.shake > 0) {
      this.shake -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
    }
    this.camera.lookAt(this.camera.position.x, look + Math.max(a.y, b.y) * 0.3, 0);
  }

  // --- The trailer -------------------------------------------------------------------------------

  private startTrailer() {
    this.mode = "trailer";
    this.trailerT = 0;
    this.trailerSeg = -1;
    this.clearFighters();
    for (const k of ["title", "select", "result", "hud"]) this.ui[k].style.display = "none";
    this.ui.trailer.style.display = "block";
    this.ui.caption.style.opacity = "0";
    this.ui.endcard.style.display = "none";
    this.ui.caption.dataset.i = "";
    this.beatT = 0;
    this.setStage(0);
    this.lineup = FIGHTERS.map((d, i) => {
      const r = buildFighter(d, 0);
      r.root.position.set(-7.5 + i * 3, 0, 0);
      r.root.rotation.y = 0;
      r.armR.rotation.x = r.armL.rotation.x = -1.1;
      this.scene.add(r.root);
      return r;
    });
  }

  private endTrailer() {
    for (const r of this.lineup) this.scene.remove(r.root);
    this.lineup = [];
    this.ui.trailer.style.display = "none";
    this.showTitle();
  }

  private caption(text: string, size = 64) {
    const c = this.ui.caption;
    c.style.transition = "none";
    c.style.opacity = "0";
    c.style.transform = "translate(-50%,-50%) scale(1.4)";
    c.style.fontSize = `${size}px`;
    c.innerHTML = text;
    requestAnimationFrame(() => {
      c.style.transition = "opacity 0.3s, transform 0.4s";
      c.style.opacity = "1";
      c.style.transform = "translate(-50%,-50%) scale(1)";
    });
  }

  private trailerFight(a: number, b: number, stage: number) {
    for (const r of this.lineup) r.root.visible = false;
    this.clearFighters();
    this.setStage(stage);
    this.game = "cpu";
    this.f = [this.makeFighter(a, 0, 0, true, 0.7), this.makeFighter(b, 1, 1, true, 0.7)];
    this.f[0].x = -2.5;
    this.f[1].x = 2.5;
  }

  private updateTrailer(dt: number) {
    const T = (this.trailerT += dt);
    // Music: a drum beat and a little tune.
    this.beatT -= dt;
    if (this.beatT <= 0 && T < 40) {
      this.beatT = 0.25;
      const n = Math.floor(T * 4);
      if (n % 2 === 0) this.beep(90, 40, 0.18, "sine", 0.12);
      if (n % 4 === 2) this.beep(1800, 1200, 0.05, "square", 0.02);
      if (T > 3) {
        const tune = [330, 0, 392, 0, 440, 392, 330, 0, 294, 0, 330, 392, 440, 0, 523, 0];
        const f = tune[n % 16];
        if (f) this.beep(f, f, 0.2, "triangle", 0.035);
      }
    }
    const seg = T < 4 ? 0 : T < 13 ? 1 : T < 20 ? 2 : T < 27 ? 3 : T < 35 ? 4 : 5;
    if (seg !== this.trailerSeg) {
      this.trailerSeg = seg;
      if (seg === 0) {
        this.caption("SIX HEROES...", 70);
        this.speak("six heroes");
        setTimeout(() => this.mode === "trailer" && this.trailerSeg === 0 && (this.caption("ONE ARENA!", 70), this.speak("one arena")), 2000);
      }
      if (seg === 2) {
        this.trailerFight(0, 4, 1);
        this.caption("PUNCHES! KICKS! COMBOS!", 56);
        this.speak("punches, kicks, combos");
      }
      if (seg === 3) {
        this.trailerFight(1, 5, 2);
        this.caption("SPECIAL MOVES!", 64);
        this.speak("special moves");
      }
      if (seg === 4) {
        this.trailerFight(2, 3, 0);
        this.caption("SUPER MOVES!!!", 72);
        this.speak("super moves");
      }
      if (seg === 5) {
        this.ui.caption.style.opacity = "0";
        this.ui.endcard.style.display = "flex";
        this.speak("knockout heroes. play now");
        this.fanfare();
      }
    }
    if (seg <= 1) {
      // The lineup, then a close-up of each hero.
      for (const r of this.lineup) {
        r.body.position.y = 1.05 + Math.sin(this.now * 6 + r.root.position.x) * 0.03;
      }
      if (seg === 0) {
        this.camera.position.set(-10 + T * 5, 2.2, 9 - T * 0.5);
        this.camera.lookAt(-6 + T * 3, 1.4, 0);
      } else {
        const i = Math.min(5, Math.floor((T - 4) / 1.5)), lt = (T - 4) % 1.5;
        const r = this.lineup[i], d = FIGHTERS[i];
        if (lt < dt * 1.5 || this.ui.caption.dataset.i !== `${i}`) {
          this.ui.caption.dataset.i = `${i}`;
          this.caption(`${d.emoji} ${d.name.toUpperCase()}<div style="font-size:26px">${d.what}</div>`, 60);
          this.speak(d.name);
          this.burst(new THREE.Vector3(r.root.position.x, 1.6, 0.6), d.fx, 40, 6, 1.4);
        }
        r.armR.rotation.x = lt > 0.5 && lt < 0.8 ? -1.57 : -1.0;
        r.root.rotation.y = Math.sin(lt * 2) * 0.3;
        if (lt > 0.5 && lt < 0.55) this.burst(new THREE.Vector3(r.root.position.x - 0.3, 1.8, 1.2), d.fx, 20, 6, 1.2);
        this.camera.position.set(r.root.position.x + 1.2 - lt * 0.8, 1.9, 4 - lt * 0.6);
        this.camera.lookAt(r.root.position.x, 1.6, 0);
      }
      return;
    }
    if (seg >= 2 && seg <= 4 && this.f.length === 2) {
      for (const f of this.f) {
        f.hp = Math.max(f.hp, 25);
        if (f.state === "ko") this.setState(f, "idle");
        if (seg === 3) f.meter = Math.max(f.meter, 30);
        if (seg === 4 && (Math.abs(T - 27.6 - f.side * 3.4) < dt)) f.meter = 100;
      }
    }
    if (seg === 5) {
      const a = this.now * 0.3;
      this.camera.position.set(Math.sin(a) * 4, 3, 11);
      this.camera.lookAt(0, 1.5, 0);
    }
  }

  // --- Sparkles and sounds -----------------------------------------------------------------------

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
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.4, (Math.random() - 0.5) * 0.4).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      this.spark(at, v, color, size * (0.5 + Math.random() * 0.8), 0.3 + Math.random() * 0.4, 6);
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
      s.vel.multiplyScalar(Math.max(0, 1 - dt * 3));
      const t = s.life / s.max;
      s.s.scale.setScalar(s.size * (0.4 + t * 0.6));
      (s.s.material as THREE.SpriteMaterial).opacity = t;
    }
  }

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
  /** The announcer's voice. */
  private speak(text: string) {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.05;
      u.pitch = 0.6;
      u.volume = 0.9;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch {
      /* no voice */
    }
  }

  // --- Controls ----------------------------------------------------------------------------------

  private bindInput() {
    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Slash", "Tab"].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.taps.add(e.code);
      this.keys.add(e.code);
      if (this.mode === "trailer" && e.code === "Escape") this.endTrailer();
      else if ((e.code === "Escape" || e.code === "KeyP") && (this.mode === "fight" || this.mode === "intro" || this.mode === "roundEnd")) this.setPaused(!this.paused);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    const cv = this.renderer.domElement;
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("mousedown", (e) => this.taps.add(`Mouse${e.button}`));
  }

  private setPaused(p: boolean) {
    this.paused = p;
    this.keys.clear();
    const box = this.ui.pause;
    box.style.display = p ? "flex" : "none";
    if (!p) return;
    box.innerHTML = "";
    this.el("div", { fontSize: "56px", fontWeight: "900", textShadow: "0 4px 10px #000" }, "⏸️ Paused", box);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", box);
    this.button(row, "▶️ Keep fighting", () => this.setPaused(false), "#3a9a6a").style.fontSize = "22px";
    this.button(row, "👥 Pick fighters", () => {
      this.setPaused(false);
      this.openSelect(this.game);
    }, "#3a7ae8");
    this.button(row, "🏠 Title", () => {
      this.setPaused(false);
      this.showTitle();
    }, "#6a6a8a");
    this.button(row, "🚪 All games", () => (location.search = ""), "#4a7ae8");
    this.el("div", { fontSize: "16px", lineHeight: "1.7", textAlign: "center", background: "rgba(0,0,0,0.5)", padding: "10px 16px", borderRadius: "12px" }, this.controlsHtml(), box);
  }

  // --- Screens -----------------------------------------------------------------------------------

  private el(tag: string, css: Partial<CSSStyleDeclaration>, html = "", parent: HTMLElement = document.body) {
    const d = document.createElement(tag);
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", userSelect: "none" }, css);
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }

  private button(parent: HTMLElement, html: string, on: () => void, color = "#3a7ae8") {
    const b = this.el("button", { padding: "10px 18px", borderRadius: "14px", border: "3px solid #fff", background: color, cursor: "pointer", fontWeight: "900", fontSize: "18px", boxShadow: "0 4px 10px rgba(0,0,0,0.3)" }, html, parent);
    b.addEventListener("click", on);
    return b;
  }

  private controlsHtml() {
    return "🎮 <b>Player 1:</b> <b>A/D</b> move · <b>W</b> or <b>Space</b> jump · <b>S</b> block · <b>J</b> punch · <b>K</b> kick · <b>L</b> special · <b>I</b> SUPER<br>" +
      "🎮 <b>Player 2:</b> <b>Arrows</b> move/jump/block · <b>,</b> punch · <b>.</b> kick · <b>/</b> special · <b>Enter</b> SUPER<br>" +
      "💡 Hit 3 times in a row for a COMBO! Specials cost ¼ of your meter. A full meter = SUPER move!";
  }

  private buildUi() {
    const panel = { position: "fixed", fontWeight: "900", textShadow: "0 2px 4px rgba(0,0,0,0.7)", pointerEvents: "none" } as Partial<CSSStyleDeclaration>;
    this.ui.hud = this.el("div", { ...panel, inset: "0", display: "none" });
    this.ui.big = this.el("div", { ...panel, top: "36%", left: "50%", transform: "translate(-50%,-50%)", fontSize: "110px", color: "#ffe040", display: "none", textShadow: "0 6px 0 #c8402a, 0 10px 20px #000", whiteSpace: "nowrap" });
    this.ui.pop = this.el("div", { ...panel, top: "22%", fontSize: "40px", color: "#ffe040", opacity: "0", transition: "opacity 0.3s" });
    this.ui.superFlash = this.el("div", { ...panel, inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "radial-gradient(rgba(0,0,0,0.1), rgba(0,0,0,0.7))", opacity: "0", transition: "opacity 0.2s", color: "#ffe040", textAlign: "center" });
    this.ui.title = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "linear-gradient(rgba(40,10,10,0.25), rgba(20,10,30,0.7))", textAlign: "center" });
    this.ui.select = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", gap: "12px", padding: "16px", background: "rgba(10,10,30,0.55)", overflowY: "auto" });
    this.ui.result = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "rgba(10,10,30,0.5)", textAlign: "center" });
    this.ui.pause = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "rgba(10,10,30,0.6)" });
    // Trailer overlay: black bars, captions, the end card and a skip button.
    this.ui.trailer = this.el("div", { position: "fixed", inset: "0", display: "none" });
    this.el("div", { position: "absolute", left: "0", right: "0", top: "0", height: "11vh", background: "#000" }, "", this.ui.trailer);
    this.el("div", { position: "absolute", left: "0", right: "0", bottom: "0", height: "11vh", background: "#000" }, "", this.ui.trailer);
    this.ui.caption = this.el("div", { position: "absolute", left: "50%", top: "72%", transform: "translate(-50%,-50%)", fontWeight: "900", color: "#ffe040", textAlign: "center", textShadow: "0 5px 0 #c8402a, 0 8px 18px #000", whiteSpace: "nowrap", opacity: "0" }, "", this.ui.trailer);
    this.button(this.ui.trailer, "⏭️ Skip", () => this.endTrailer(), "#3a3a4a").style.cssText += ";position:absolute;right:16px;bottom:2vh;font-size:16px;padding:6px 14px";
    this.ui.endcard = this.el("div", { position: "absolute", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "rgba(0,0,0,0.55)", textAlign: "center" }, "", this.ui.trailer);
    this.el("div", { fontSize: "90px", fontWeight: "900", color: "#ffe040", textShadow: "0 6px 0 #c8402a, 0 10px 24px #000" }, "🥊 KNOCKOUT HEROES", this.ui.endcard);
    this.el("div", { fontSize: "26px", fontWeight: "900" }, "6 Heroes · Special Moves · SUPER Moves · Arcade · VS CPU · 2 Players", this.ui.endcard);
    this.el("div", { fontSize: "40px", fontWeight: "900", color: "#8affff" }, "PLAY NOW!", this.ui.endcard);
    const er = this.el("div", { display: "flex", gap: "12px" }, "", this.ui.endcard);
    this.button(er, "▶️ Play!", () => this.endTrailer(), "#e8503a").style.fontSize = "24px";
    this.button(er, "🔁 Watch again", () => {
      for (const r of this.lineup) this.scene.remove(r.root);
      this.startTrailer();
    }, "#6a4ab8");
  }

  private showTitle() {
    this.mode = "title";
    this.clearFighters();
    for (const k of ["select", "result", "hud", "big", "pause"]) this.ui[k].style.display = "none";
    this.setStage(0);
    // Two heroes face off behind the menu.
    this.f = [this.makeFighter(0, 0, 0, true, 0), this.makeFighter(4, 0, 1, true, 0)];
    this.f[0].x = -2.2;
    this.f[1].x = 2.2;
    const t = this.ui.title;
    t.style.display = "flex";
    t.innerHTML = "";
    this.el("div", { fontSize: "84px", fontWeight: "900", color: "#ffe040", textShadow: "0 6px 0 #c8402a, 0 10px 24px #000" }, "🥊 Knockout Heroes", t);
    this.el("div", { fontSize: "21px", maxWidth: "640px", textShadow: "0 2px 4px #000" }, this.save.cleared ? `🏆 Arcade champion! You've won ${this.save.wins} fights.` : "Pick one of 6 heroes and battle! Punch, kick, block, use special moves, and fill your meter for a <b>SUPER move</b>!", t);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", t);
    this.button(row, "🏆 Arcade", () => this.openSelect("arcade"), "#e8503a").style.fontSize = "24px";
    this.button(row, "🤖 VS Computer", () => this.openSelect("cpu"), "#3a7ae8").style.fontSize = "24px";
    this.button(row, "👫 2 Players", () => this.openSelect("2p"), "#3a9a6a").style.fontSize = "24px";
    const row2 = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", t);
    this.button(row2, "🎬 Watch Trailer", () => this.startTrailer(), "#8a3ae8").style.fontSize = "22px";
    this.button(row2, "🏠 All games", () => (location.search = ""), "#6a6a8a");
    this.el("div", { fontSize: "15px", lineHeight: "1.7", background: "rgba(0,0,0,0.5)", padding: "10px 16px", borderRadius: "12px" }, this.controlsHtml(), t);
    this.el("div", { fontSize: "14px", opacity: "0.85" }, `🔖 ${VERSION}`, t);
  }

  private openSelect(game: Game) {
    this.game = game;
    this.mode = "select";
    this.picks = [];
    this.picking = 0;
    this.clearFighters();
    for (const k of ["title", "result", "hud", "big"]) this.ui[k].style.display = "none";
    this.ui.select.style.display = "flex";
    this.renderSelect();
  }

  private renderSelect() {
    const s = this.ui.select;
    s.innerHTML = "";
    const who = this.picking === 0 ? (this.game === "2p" ? "PLAYER 1, pick your hero!" : "Pick your hero!") : this.game === "2p" ? "PLAYER 2, pick your hero!" : "Pick who you'll fight!";
    this.el("div", { fontSize: "44px", fontWeight: "900", color: "#ffe040", textShadow: "0 4px 0 #c8402a, 0 6px 14px #000" }, who, s);
    if (this.game === "cpu") {
      const dr = this.el("div", { display: "flex", gap: "8px", alignItems: "center", fontSize: "18px", fontWeight: "900" }, "Computer: ", s);
      for (const [label, v] of [["😊 Easy", 0.15], ["😠 Medium", 0.5], ["😈 Hard", 0.85]] as const) {
        const b = this.button(dr, label, () => {
          this.diff = v;
          this.renderSelect();
        }, this.diff === v ? "#e8503a" : "#4a4a6a");
        b.style.fontSize = "15px";
        b.style.padding = "6px 12px";
      }
    }
    const grid = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "12px", width: "min(1100px, 96vw)" }, "", s);
    const bar = (v: number, max: number) => `<span style="display:inline-block;width:90px;height:10px;border-radius:5px;background:rgba(0,0,0,0.5);overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${(v / max) * 100}%;background:#ffe040"></span></span>`;
    FIGHTERS.forEach((d, i) => {
      const c = d.colors[0];
      const card = this.button(grid, `<div style="font-size:46px">${d.emoji}</div><div style="font-size:26px">${d.name}</div><div style="font-size:14px;font-weight:600;margin:4px 0">${d.what}</div>
        <div style="font-size:13px;text-align:left;line-height:1.6">💪 Power ${bar(d.power, 1.4)}<br>💨 Speed ${bar(d.speed, 1.35)}<br>❤️ Health ${bar(d.hp, 130)}<br>✨ Special: <b>${d.special}</b><br>💥 SUPER: <b>${d.superName}</b></div>`, () => this.pick(i), `#${c.shirt.toString(16).padStart(6, "0")}`);
      card.style.textShadow = "0 2px 3px #000";
      if (this.picks[0]?.id === i) card.style.outline = "5px solid #3affff";
    });
    const br = this.el("div", { display: "flex", gap: "10px" }, "", s);
    this.button(br, "🎲 Random", () => this.pick(Math.floor(Math.random() * FIGHTERS.length)), "#6a4ab8");
    this.button(br, "⬅️ Back", () => this.showTitle(), "#6a6a8a");
  }

  private pick(i: number) {
    this.beep(600, 900, 0.1, "square", 0.04);
    this.speak(FIGHTERS[i].name);
    // Same hero as the other player? Use the other color.
    const alt = this.picks.length === 1 && this.picks[0].id === i ? 1 : 0;
    this.picks.push({ id: i, alt });
    if (this.game === "arcade") {
      const others = FIGHTERS.map((_, k) => k).filter((k) => k !== i).sort(() => Math.random() - 0.5);
      this.ladder = others;
      this.ladderIdx = 0;
      this.arcadeFight();
      return;
    }
    if (this.picks.length === 1) {
      this.picking = 1;
      this.renderSelect();
      return;
    }
    this.startMatch(this.picks[0], this.picks[1], this.diff, Math.floor(Math.random() * 3));
  }

  private big(text: string) {
    this.ui.big.style.display = "block";
    this.ui.big.innerHTML = text;
  }

  private popT?: number;
  private popText(text: string, side: number) {
    const p = this.ui.pop;
    p.innerHTML = text;
    p.style.left = side === 0 ? "8%" : "";
    p.style.right = side === 1 ? "8%" : "";
    p.style.opacity = "1";
    clearTimeout(this.popT);
    this.popT = window.setTimeout(() => (p.style.opacity = "0"), 1200);
    this.beep(800, 1600, 0.2, "square", 0.05);
  }

  private updateHud() {
    const [a, b] = this.f;
    const hpBar = (f: F, right: boolean) => {
      const pct = clamp(f.hp / f.max, 0, 1) * 100;
      const col = pct > 50 ? "#3aff8a" : pct > 25 ? "#ffd040" : "#ff4a4a";
      return `<div style="position:absolute;top:14px;${right ? "right" : "left"}:16px;width:40vw;text-align:${right ? "right" : "left"}">
        <div style="font-size:22px">${right ? `${"⭐".repeat(f.wins)} ` : ""}${f.def.emoji} ${f.def.name}${this.game === "2p" ? ` (P${f.side + 1})` : f.cpu ? " (CPU)" : ""}${right ? "" : ` ${"⭐".repeat(f.wins)}`}</div>
        <div style="height:24px;border:3px solid #fff;border-radius:8px;background:rgba(0,0,0,0.5);overflow:hidden;display:flex;justify-content:${right ? "flex-end" : "flex-start"}"><div style="width:${pct}%;background:linear-gradient(${right ? "270deg" : "90deg"},${col},#fff8)"></div></div></div>
        <div style="position:absolute;bottom:16px;${right ? "right" : "left"}:16px;width:28vw;text-align:${right ? "right" : "left"}">
        <div style="font-size:16px;color:${f.meter >= 100 ? "#ffe040" : "#fff"}">${f.meter >= 100 ? `💥 SUPER READY! (${f.side === 0 ? "I" : "Enter"})` : "⚡ Power meter"}</div>
        <div style="height:16px;border:3px solid #fff;border-radius:8px;background:rgba(0,0,0,0.5);overflow:hidden;display:flex;justify-content:${right ? "flex-end" : "flex-start"}"><div style="width:${f.meter}%;background:${f.meter >= 100 ? "linear-gradient(90deg,#ffe040,#ff6a3a)" : "#3affff"}"></div></div></div>`;
    };
    this.ui.hud.innerHTML = hpBar(a, false) + hpBar(b, true) +
      `<div style="position:absolute;top:10px;left:50%;transform:translateX(-50%);font-size:44px;text-align:center">${Math.ceil(this.timer)}<div style="font-size:15px">ROUND ${this.round}</div></div>` +
      `<div style="position:absolute;bottom:16px;left:50%;transform:translateX(-50%);font-size:16px;background:rgba(0,0,0,0.5);padding:6px 12px;border-radius:10px;white-space:nowrap">${this.game === "2p" ? "P1: J punch · K kick · L special · S block &nbsp;|&nbsp; P2: , punch · . kick · / special · ⬇️ block" : "👊 <b>J</b> or <b>Click</b> punch · 🦵 <b>K</b> or <b>Right-click</b> kick · ✨ <b>L</b> special · 🛡️ <b>S</b> block · <b>W</b> jump"}</div>`;
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
