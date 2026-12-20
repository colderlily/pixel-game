// Pirate Seas: sail your own pirate ship! Fire cannons, dig up treasure, beat 4 pirate captains to
// get 4 map pieces, then find Serpent Island and defeat the giant Sea Serpent.

import * as THREE from "three";
import { glow } from "../sprout/look";
import { bake, SPARK_TEX } from "../dragon/models";
import { buildBarrel, buildChest, buildIsland, buildPort, buildSerpent, buildShip, buildX, PAINTS, type SerpentRig, type ShipRig } from "./models";

const SAVE_KEY = "pirate-seas-v1";
const VERSION = "Version 1";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function segDist(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const ab = b.clone().sub(a), l2 = ab.lengthSq();
  const t = l2 > 0 ? clamp(c.clone().sub(a).dot(ab) / l2, 0, 1) : 0;
  return a.clone().addScaledVector(ab, t).distanceTo(c);
}
/** How high the sea is here. */
const wave = (x: number, z: number, t: number) => 0.55 * Math.sin(x * 0.06 + t * 1.2) + 0.4 * Math.sin(z * 0.08 + t) + 0.2 * Math.sin((x - z) * 0.13 + t * 1.7);
const GRAV = 20;

// --- The map -------------------------------------------------------------------------------------

const SPAWN: [number, number, number] = [0, 75, 0];
const SERPENT_AT = new THREE.Vector3(0, 0, -680);
const FOG_R = 170;
interface Captain { name: string; emoji: string; isle: string; at: [number, number]; r: number; sail: number; flag: number; hull: number }
const CAPTAINS: Captain[] = [
  { name: "Captain Salty Sam", emoji: "🦜", isle: "Parrot Cove", at: [430, -140], r: 26, sail: 0xe84a3a, flag: 0x1a1a1a, hull: 0x5a3a2a },
  { name: "Captain Barnacle Bea", emoji: "🐚", isle: "Shell Reef", at: [-440, -90], r: 22, sail: 0xb06ae8, flag: 0x3a1a5a, hull: 0x3a3a5a },
  { name: "Captain Grumbleguts", emoji: "🦀", isle: "Crab Rock", at: [320, 400], r: 28, sail: 0xff9a3a, flag: 0x8a1a1a, hull: 0x6a2a1a },
  { name: "Captain Ironhook", emoji: "⚓", isle: "Skull Isle", at: [-340, 420], r: 30, sail: 0x3a3a3a, flag: 0x1a1a1a, hull: 0x2a2a30 },
];
const TREASURE_ISLES: Array<[number, number, number]> = [[170, -260, 14], [-200, -300, 16], [-250, 150, 13], [210, 180, 15], [560, 200, 16], [-560, 260, 14], [80, 560, 15]];

const UPGRADES = [
  { id: "cannon", name: "Big Cannons", emoji: "💣", what: "Cannonballs do more damage", costs: [60, 130, 210] },
  { id: "reload", name: "Fast Crew", emoji: "🏴‍☠️", what: "Reload cannons faster", costs: [50, 110] },
  { id: "hull", name: "Iron Hull", emoji: "🛡️", what: "+3 hearts", costs: [50, 100, 170] },
  { id: "sails", name: "Speedy Sails", emoji: "⛵", what: "Sail 12% faster", costs: [50, 110] },
] as const;
type UpId = (typeof UPGRADES)[number]["id"];

interface Save { gold: number; upg: Partial<Record<UpId, number>>; paint: number; owned: number[]; captains: number[]; taken: number[]; treasure: number[]; won: boolean; pos?: [number, number, number] }
const freshSave = (): Save => ({ gold: 0, upg: {}, paint: 0, owned: [0], captains: [], taken: [], treasure: [], won: false });

interface Enemy { rig: THREE.Group; pos: THREE.Vector3; heading: number; speed: number; hp: number; max: number; size: number; cd: number; home: THREE.Vector3; captain: number; sink: number; dead: number; orbit: number; name: string }
interface Ball { o: THREE.Mesh; vel: THREE.Vector3; life: number; mine: boolean; dmg: number; lock?: THREE.Object3D }
interface Target { o: THREE.Object3D; name: string; p: THREE.Vector3; r: number; hit: (dmg: number, at: THREE.Vector3) => void; hp?: () => string }
interface Spark { s: THREE.Sprite; vel: THREE.Vector3; life: number; max: number; size: number; grav: number }
interface Serpent { rig: SerpentRig; hp: number; max: number; awake: boolean; th: number; center: THREE.Vector3; hist: THREE.Vector3[]; up: boolean; phase: number; cd: number; atk: number; charge: number; flash: number }

export class PirateGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.5, 4000);
  private sun = new THREE.DirectionalLight(0xfff0d8, 2.3);
  private save: Save = freshSave();

  // Your ship.
  private rig!: ShipRig;
  private pos = new THREE.Vector3(SPAWN[0], 0, SPAWN[1]);
  private heading = SPAWN[2];
  private speed = 0;
  private sail = 1;
  private turnLean = 0;
  private hearts = 12;
  private hurtT = 0;
  private reload = 0;
  private gust = 100;
  private gusting = false;
  private healT = 0;

  // The world.
  private ocean!: THREE.Mesh;
  private islands: Array<[number, number, number]> = [];
  private enemies: Enemy[] = [];
  private balls: Ball[] = [];
  private barrels: Array<{ id: number; g: THREE.Group }> = [];
  private xs: Array<{ id: number; g: THREE.Group; at: THREE.Vector3 }> = [];
  private serpent?: Serpent;
  private fog!: THREE.Mesh;
  private aimRing!: THREE.Mesh;
  private sparks: Spark[] = [];
  private sparkIdx = 0;
  private ballGeo = new THREE.SphereGeometry(0.45, 10, 8);
  private ballMat = new THREE.MeshLambertMaterial({ color: 0x2a2a30 });
  private fireMat = glow(0xff7a2a);

  // Controls and screens.
  private keys = new Set<string>();
  private mouseFire = false;
  private camYaw = 0;
  private camPitch = 0.28;
  private camDist = 30;
  private mouseIdle = 9;
  private lock?: THREE.Object3D;
  private playing = false;
  private paused = false;
  private now = 0;
  private last = performance.now();
  private ui: Record<string, HTMLElement> = {};
  private radar!: CanvasRenderingContext2D;
  private audio?: AudioContext;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";
    document.title = "Pirate Seas";

    this.loadSave();
    this.buildWorld();
    this.makeShip();
    this.buildUi();
    this.bindInput();
    this.resize();
    this.camYaw = this.heading;
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pagehide", () => this.writeSave());
    window.addEventListener("beforeunload", () => this.writeSave());
    document.addEventListener("visibilitychange", () => document.hidden && this.writeSave());
    setInterval(() => this.playing && this.writeSave(), 10000);
    requestAnimationFrame(() => this.frame());
  }

  // --- Building the sea --------------------------------------------------------------------------

  private buildWorld() {
    const s = this.scene;
    s.fog = new THREE.Fog(0xa8d8f0, 250, 1100);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(2500, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "varying vec3 vP; void main(){ vec3 c = mix(vec3(0.68,0.86,0.96), vec3(0.25,0.55,0.92), smoothstep(0.0,0.5,vP.y)); gl_FragColor = vec4(c,1.0); }",
      }),
    );
    sky.name = "sky";
    s.add(sky);
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(60, 20, 12), new THREE.MeshBasicMaterial({ color: 0xfff4c0, fog: false }));
    sunBall.position.set(1200, 900, -1500);
    sunBall.name = "sunball";
    s.add(sunBall);
    this.sun.position.set(300, 400, -300);
    s.add(this.sun, new THREE.HemisphereLight(0xcfe8ff, 0x2a6a8a, 0.9), new THREE.AmbientLight(0xffffff, 0.2));

    // The ocean follows you around and moves with waves.
    const og = new THREE.PlaneGeometry(1400, 1400, 140, 140);
    og.rotateX(-Math.PI / 2);
    this.ocean = new THREE.Mesh(og, new THREE.MeshPhongMaterial({ color: 0x2a90d8, flatShading: true, shininess: 60, specular: 0x88ccff }));
    s.add(this.ocean);

    // Home port.
    const port = bake(buildPort());
    s.add(port);
    this.islands.push([0, 0, 38]);
    for (let k = 0; k < 6; k++) this.islands.push([0, 30 + k * 4.4, 4]);
    // Captain islands, treasure islands and rocks.
    const scenery = new THREE.Group();
    CAPTAINS.forEach((c, i) => {
      const g = buildIsland(c.r, 20 + i * 7);
      g.position.set(c.at[0], 0, c.at[1]);
      scenery.add(g);
      this.islands.push([c.at[0], c.at[1], c.r * 1.2]);
    });
    TREASURE_ISLES.forEach(([x, z, r], i) => {
      const g = buildIsland(r, 50 + i * 13);
      g.position.set(x, 0, z);
      scenery.add(g);
      this.islands.push([x, z, r * 1.2]);
      if (this.save.treasure.includes(i)) return;
      const xg = buildX();
      const a = Math.atan2(-z, -x);
      const at = new THREE.Vector3(x + Math.cos(a) * r * 0.75, 1.45, z + Math.sin(a) * r * 0.75);
      xg.position.copy(at);
      s.add(xg);
      this.xs.push({ id: i, g: xg, at });
    });
    const sr = buildIsland(34, 99, false);
    sr.position.copy(SERPENT_AT);
    sr.scale.set(1, 1.4, 1);
    scenery.add(sr);
    this.islands.push([SERPENT_AT.x, SERPENT_AT.z, 40]);
    const r = rng(3);
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2, d = 120 + r() * 780;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (this.islands.some(([ix, iz, ir]) => Math.hypot(ix - x, iz - z) < ir + 30) || Math.hypot(x - SERPENT_AT.x, z - SERPENT_AT.z) < FOG_R + 20) continue;
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(3 + r() * 4, 0), new THREE.MeshLambertMaterial({ color: 0x8a8a98, flatShading: true }));
      rk.position.set(x, 0, z);
      rk.scale.y = 1 + r() * 1.5;
      rk.rotation.set(r(), r(), r());
      scenery.add(rk);
      this.islands.push([x, z, 5 + rk.scale.y]);
    }
    s.add(bake(scenery));

    // The storm around Serpent Island, until you have all 4 map pieces.
    this.fog = new THREE.Mesh(
      new THREE.CylinderGeometry(FOG_R, FOG_R, 120, 48, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x3a3a5a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.fog.position.set(SERPENT_AT.x, 40, SERPENT_AT.z);
    s.add(this.fog);

    // Floating gold barrels.
    const br = rng(17);
    for (let id = 0; id < 40; id++) {
      const a = br() * Math.PI * 2, d = 90 + br() * 700;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (this.save.taken.includes(id) || this.islands.some(([ix, iz, ir]) => Math.hypot(ix - x, iz - z) < ir + 8)) continue;
      const g = buildBarrel();
      g.position.set(x, 0, z);
      s.add(g);
      this.barrels.push({ id, g });
    }

    // Pirates!
    CAPTAINS.forEach((c, i) => {
      const home = new THREE.Vector3(c.at[0], 0, c.at[1]);
      if (!this.save.captains.includes(i)) this.addEnemy(home, i);
      for (let k = 0; k < 2; k++) this.addEnemy(home, -1);
    });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.5;
      this.addEnemy(new THREE.Vector3(Math.cos(a) * 260, 0, Math.sin(a) * 260), -1);
    }

    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(2.2, 3, 28), new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.visible = false;
    s.add(this.aimRing);

    for (let i = 0; i < 700; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, depthWrite: false, transparent: true }));
      sp.visible = false;
      s.add(sp);
      this.sparks.push({ s: sp, vel: new THREE.Vector3(), life: 0, max: 1, size: 1, grav: 0 });
    }
    this.updateFog();
  }

  private addEnemy(home: THREE.Vector3, captain: number) {
    const c = CAPTAINS[captain];
    const size = captain >= 0 ? 1.45 : 0.9;
    const paint = c ? { name: "", emoji: "", cost: 0, hull: c.hull, trim: 0xffc830, sail: c.sail, flag: c.flag } : { name: "", emoji: "", cost: 0, hull: 0x5a4030, trim: 0x8a6a4a, sail: 0x3a3a3a, flag: 0x1a1a1a };
    const rig = bake(buildShip(paint, size, captain >= 0 ? 3 : 1).root);
    const a = Math.random() * Math.PI * 2, R = captain >= 0 ? 75 : 60 + Math.random() * 40;
    const pos = home.clone().add(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R));
    rig.position.copy(pos);
    this.scene.add(rig);
    const max = captain >= 0 ? 45 : 8;
    this.enemies.push({ rig, pos, heading: Math.random() * 6, speed: 8, hp: max, max, size, cd: 3 + Math.random() * 2, home: home.clone(), captain, sink: 0, dead: 0, orbit: Math.random() < 0.5 ? 1 : -1, name: c ? `${c.emoji} ${c.name}` : "🏴‍☠️ Pirate sloop" });
  }

  private updateFog() {
    this.fog.visible = this.save.captains.length < 4 && !this.save.won;
  }

  private makeShip() {
    if (this.rig) this.scene.remove(this.rig.root);
    this.rig = buildShip(PAINTS[this.save.paint] ?? PAINTS[0], 1, 2);
    this.scene.add(this.rig.root);
  }

  // --- Saving ------------------------------------------------------------------------------------

  private loadSave() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Save | null;
      if (d) this.save = { ...freshSave(), ...d };
    } catch {
      /* start fresh */
    }
    if (this.save.pos) {
      const [x, z, h] = this.save.pos;
      this.pos.set(x, 0, z);
      this.heading = h;
    }
    this.hearts = this.maxHearts();
  }

  private writeSave() {
    this.save.pos = [+this.pos.x.toFixed(1), +this.pos.z.toFixed(1), +this.heading.toFixed(2)];
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* no saving */
    }
  }

  private lv(id: UpId) {
    return this.save.upg[id] ?? 0;
  }
  private maxHearts() {
    return 12 + this.lv("hull") * 3;
  }

  // --- Main loop -----------------------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    this.now += dt;
    if (this.playing && !this.paused) this.update(dt);
    else {
      this.floatShip(dt);
      if (!this.playing) {
        const a = performance.now() / 8000;
        this.camera.position.set(this.pos.x + Math.sin(a) * 34, 12, this.pos.z + Math.cos(a) * 34);
        this.camera.lookAt(this.pos.x, 4, this.pos.z);
      }
    }
    this.moveOcean();
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    this.sailShip(dt);
    this.updateCannons(dt);
    this.updateEnemies(dt);
    this.updateSerpent(dt);
    this.updateBalls(dt);
    this.updatePickups(dt);
    this.updateSparks(dt);
    this.placeCamera(dt);
    this.updateHud();
  }

  private moveOcean() {
    const step = 1400 / 140;
    const ox = Math.round(this.camera.position.x / step) * step, oz = Math.round(this.camera.position.z / step) * step;
    this.ocean.position.set(ox, 0, oz);
    const p = this.ocean.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, wave(p.getX(i) + ox, p.getZ(i) + oz, this.now));
    p.needsUpdate = true;
    this.scene.getObjectByName("sky")!.position.copy(this.camera.position);
    const sb = this.scene.getObjectByName("sunball")!;
    sb.position.set(this.camera.position.x + 1200, 900, this.camera.position.z - 1500);
    for (const b of this.barrels) {
      b.g.position.y = wave(b.g.position.x, b.g.position.z, this.now) + 0.3;
      b.g.rotation.z = Math.sin(this.now + b.id) * 0.2;
    }
  }

  // --- Sailing -----------------------------------------------------------------------------------

  private forward(h = this.heading, v = new THREE.Vector3()) {
    return v.set(Math.sin(h), 0, Math.cos(h));
  }

  private sailShip(dt: number) {
    const k = this.keys;
    const turn = (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) - (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0);
    this.gusting = (k.has("ShiftLeft") || k.has("ShiftRight")) && this.gust > 0 && this.sail > 0;
    this.gust = clamp(this.gust + (this.gusting ? -25 : 12) * dt, 0, 100);
    const target = [0, 7, 13, 19][this.sail] * (1 + 0.12 * this.lv("sails")) * (this.gusting ? 1.7 : 1);
    this.speed += (target - this.speed) * Math.min(1, dt * 0.9);
    this.heading += turn * (0.3 + 0.45 * Math.min(1, this.speed / 13)) * dt;
    this.turnLean += (turn * Math.min(1, this.speed / 13) - this.turnLean) * Math.min(1, dt * 2);
    this.pos.addScaledVector(this.forward(), this.speed * dt);
    this.mouseIdle += dt;

    // Islands and rocks are solid.
    for (const [x, z, r] of this.islands) {
      const dx = this.pos.x - x, dz = this.pos.z - z, d = Math.hypot(dx, dz), min = r + 5;
      if (d < min) {
        this.pos.x = x + (dx / d) * min;
        this.pos.z = z + (dz / d) * min;
        if (this.speed > 6) {
          this.toast("💥 Bonk! Watch out for land!", 1500);
          this.beep(150, 80, 0.2);
        }
        this.speed *= 0.6;
      }
    }
    if (this.fog.visible) {
      const dx = this.pos.x - SERPENT_AT.x, dz = this.pos.z - SERPENT_AT.z, d = Math.hypot(dx, dz);
      if (d < FOG_R + 6) {
        this.pos.x = SERPENT_AT.x + (dx / d) * (FOG_R + 6);
        this.pos.z = SERPENT_AT.z + (dz / d) * (FOG_R + 6);
        this.speed *= 0.5;
        if (Math.floor(this.now) % 4 === 0) this.toast(`🌩️ A magic storm blocks the way! You need all 4 map pieces (you have ${this.save.captains.length}).`);
      }
    }
    // The edge of the map.
    if (this.pos.length() > 950) {
      const back = Math.atan2(-this.pos.x, -this.pos.z);
      this.heading += angleDiff(back, this.heading) * Math.min(1, dt * 1.2);
      if (Math.floor(this.now * 2) % 6 === 0) this.toast("🌊 The sea is too wild out here! Turning back...");
    }
    // Heal at home port.
    if (this.pos.length() < 95) {
      this.healT += dt;
      if (this.healT > 0.4 && this.hearts < this.maxHearts()) {
        this.healT = 0;
        this.hearts++;
        this.burst(this.pos.clone().setY(4), 0x6affb0, 8, 4, 1.2);
        this.beep(660, 990, 0.1);
      }
    }
    if (this.hurtT > 0) this.hurtT -= dt;
    // Foam behind the ship.
    if (this.speed > 3 && Math.random() < 0.6) {
      const back = this.pos.clone().addScaledVector(this.forward(), -5);
      this.spark(back.add(new THREE.Vector3((Math.random() - 0.5) * 3, wave(back.x, back.z, this.now) + 0.3, 0)), new THREE.Vector3(0, 0.5, 0), 0xffffff, 1.4, 1.2);
    }
    this.floatShip(dt);
  }

  private floatShip(dt: number) {
    const r = this.rig, f = this.forward(), t = this.now;
    const y = wave(this.pos.x, this.pos.z, t);
    const front = wave(this.pos.x + f.x * 4, this.pos.z + f.z * 4, t) - wave(this.pos.x - f.x * 4, this.pos.z - f.z * 4, t);
    const side = wave(this.pos.x + f.z * 2, this.pos.z - f.x * 2, t) - wave(this.pos.x - f.z * 2, this.pos.z + f.x * 2, t);
    r.root.position.set(this.pos.x, y - 0.3, this.pos.z);
    r.root.rotation.set(0, 0, 0);
    r.root.rotateY(this.heading);
    r.root.rotateX(-front * 0.12);
    r.root.rotateZ(side * 0.15 - this.turnLean * 0.12);
    const puff = 0.3 + (this.sail / 3) * 0.9 + (this.gusting ? 0.4 : 0);
    r.sails.forEach((s, i) => {
      s.scale.set(1, this.sail === 0 ? 0.25 : 1, puff + Math.sin(t * 3 + i) * 0.05);
      s.position.y = s.userData.y ??= s.position.y;
      if (this.sail === 0) s.position.y = s.userData.y + 2;
    });
    r.flag.rotation.y = Math.PI / 2 + Math.sin(t * 4) * 0.25;
    r.root.visible = this.hurtT <= 0 || Math.floor(this.hurtT * 12) % 2 === 0;
    void dt;
  }

  private placeCamera(dt: number) {
    if (this.mouseIdle > 2.5) this.camYaw += angleDiff(this.heading, this.camYaw) * Math.min(1, dt * 0.8);
    const f = this.camForward();
    const target = this.pos.clone().setY(6);
    const cam = target.clone().addScaledVector(f, -this.camDist);
    cam.y = Math.max(cam.y, wave(cam.x, cam.z, this.now) + 1.5);
    this.camera.position.lerp(cam, 1 - Math.exp(-dt * 10));
    this.camera.lookAt(target);
    const fov = this.gusting ? 70 : 60;
    this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3);
    this.camera.updateProjectionMatrix();
  }

  private camForward(v = new THREE.Vector3()) {
    return v.set(Math.sin(this.camYaw) * Math.cos(this.camPitch), -Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
  }

  private hurt(msg: string) {
    if (this.hurtT > 0) return;
    this.hearts--;
    this.hurtT = 0.8;
    this.beep(160, 60, 0.35, "sawtooth", 0.08);
    this.flashScreen();
    if (this.hearts <= 0) this.sink();
    else this.toast(msg, 1500);
  }

  private sink() {
    const lost = Math.min(15, this.save.gold);
    this.save.gold -= lost;
    this.toast(`💀 Your ship sank${lost ? ` and you lost ${lost} gold` : ""}! The crew swam back to port and fixed her up.`, 5000);
    this.burst(this.pos.clone().setY(2), 0x9a6a3a, 50, 10, 2);
    this.pos.set(SPAWN[0], 0, SPAWN[1]);
    this.heading = SPAWN[2];
    this.camYaw = this.heading;
    this.speed = 0;
    this.hearts = this.maxHearts();
    this.hurtT = 3;
    for (const b of this.balls) if (!b.mine) b.life = 0;
    if (this.serpent) this.serpent.awake = false;
  }

  // --- Cannons -----------------------------------------------------------------------------------

  private targets(): Target[] {
    const list: Target[] = [];
    for (const e of this.enemies) {
      if (e.dead > 0 || e.sink > 0) continue;
      list.push({ o: e.rig, name: e.name, p: e.pos.clone().setY(2 * e.size), r: 4.2 * e.size, hit: (d, at) => this.hitEnemy(e, d, at), hp: () => `${Math.ceil(e.hp)}/${e.max}` });
    }
    const s = this.serpent;
    if (s?.awake) {
      list.push({ o: s.rig.head, name: "🐉 Sea Serpent", p: s.rig.head.position.clone(), r: 4.5, hit: (d, at) => this.hitSerpent(d, at), hp: () => `${Math.ceil(s.hp)}/${s.max}` });
      s.rig.segs.forEach((sg, i) => {
        if (sg.position.y > -0.5 && i % 2 === 0) list.push({ o: sg, name: "🐉 Sea Serpent", p: sg.position.clone(), r: 3, hit: (d, at) => this.hitSerpent(d * 0.5, at) });
      });
    }
    return list;
  }

  /** Where your cannons are aiming: your locked target, or a spot on the water in front of the camera. */
  private aimPoint(): { at: THREE.Vector3; target?: Target } {
    const t = this.lockTarget();
    if (t) {
      const o = this.enemies.find((e) => e.rig === t.o);
      const lead = o ? this.forward(o.heading).multiplyScalar(o.speed * (t.p.distanceTo(this.pos) / 60)) : new THREE.Vector3();
      return { at: t.p.clone().add(lead), target: t };
    }
    const range = clamp(150 - this.camPitch * 260, 30, 150);
    const at = this.pos.clone().add(new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)).multiplyScalar(range));
    // Snap onto a ship that's close to where you're aiming.
    let best: Target | undefined, bd = 18;
    for (const tg of this.targets()) {
      const d = Math.hypot(tg.p.x - at.x, tg.p.z - at.z);
      if (d < bd && tg.p.distanceTo(this.pos) < 170) {
        bd = d;
        best = tg;
      }
    }
    if (best) return { at: best.p.clone(), target: best };
    at.y = wave(at.x, at.z, this.now);
    return { at };
  }

  private updateCannons(dt: number) {
    this.reload -= dt;
    const aim = this.aimPoint();
    this.aimRing.visible = true;
    this.aimRing.position.set(aim.at.x, Math.max(0.3, aim.target ? aim.at.y - 1.5 : aim.at.y + 0.3), aim.at.z);
    this.aimRing.scale.setScalar(aim.target ? 2 : 1 + Math.sin(this.now * 6) * 0.1);
    (this.aimRing.material as THREE.MeshBasicMaterial).color.setHex(this.reload > 0 ? 0x8a8a8a : aim.target ? 0xffe040 : 0xff3a3a);
    if (!(this.keys.has("Space") || this.keys.has("KeyF") || this.mouseFire) || this.reload > 0) return;
    this.reload = 1.4 * [1, 0.78, 0.6][this.lv("reload")];
    // Fire from the side of the ship that faces the target.
    const right = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
    const side = aim.at.clone().sub(this.pos).dot(right) >= 0 ? 1 : -1;
    this.rig.root.updateMatrixWorld(true);
    const dmg = 2 * [1, 1.35, 1.7, 2.1][this.lv("cannon")];
    for (let k = 0; k < 3; k++) {
      const from = this.rig.root.localToWorld(new THREE.Vector3(side * 2.7, 1.3, 1.2 - k * 1.8));
      const spot = aim.at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3));
      this.fireBall(from, spot, true, dmg, aim.target?.o);
      this.burst(from, 0xd8d8d8, 6, 4, 2);
      this.spark(from, new THREE.Vector3(), 0xffb040, 2.5, 0.15);
    }
    this.beep(120, 40, 0.35, "sawtooth", 0.1);
  }

  /** A cannonball that flies in an arc and lands on the target. */
  private fireBall(from: THREE.Vector3, to: THREE.Vector3, mine: boolean, dmg: number, lock?: THREE.Object3D) {
    const flat = Math.hypot(to.x - from.x, to.z - from.z), h = mine ? 60 : 48;
    const T = Math.max(0.3, flat / h);
    const vel = new THREE.Vector3((to.x - from.x) / T, (to.y - from.y) / T + 0.5 * GRAV * T, (to.z - from.z) / T);
    const o = new THREE.Mesh(this.ballGeo, mine ? this.ballMat : this.fireMat);
    o.position.copy(from);
    this.scene.add(o);
    this.balls.push({ o, vel, life: T + 2, mine, dmg, lock });
  }

  private updateBalls(dt: number) {
    const targets = this.targets();
    const me = this.pos.clone().setY(2);
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i], from = b.o.position.clone();
      b.life -= dt;
      b.vel.y -= GRAV * dt;
      // Locked shots get a little nudge toward the target.
      const lt = b.mine && b.lock ? targets.find((t) => t.o === b.lock) : undefined;
      if (lt) {
        const dx = lt.p.x - b.o.position.x, dz = lt.p.z - b.o.position.z;
        b.vel.x += clamp(dx, -30, 30) * dt * 1.5;
        b.vel.z += clamp(dz, -30, 30) * dt * 1.5;
      }
      b.o.position.addScaledVector(b.vel, dt);
      if (!b.mine && Math.random() < 0.5) this.spark(b.o.position.clone(), new THREE.Vector3(), 0xff8a3a, 0.9, 0.3);
      let done = b.life <= 0;
      if (b.mine) {
        for (const t of targets) {
          if (segDist(from, b.o.position, t.p) < t.r) {
            t.hit(b.dmg, b.o.position.clone());
            done = true;
            break;
          }
        }
      } else if (segDist(from, b.o.position, me) < 4.2) {
        done = true;
        this.burst(b.o.position, 0xff8a3a, 16, 6, 1.4);
        this.burst(b.o.position, 0x9a6a3a, 10, 8, 0.8);
        this.hurt("💥 Your ship got hit by a cannonball!");
      }
      const sea = wave(b.o.position.x, b.o.position.z, this.now);
      if (!done && b.o.position.y < sea) {
        done = true;
        for (let k = 0; k < 14; k++) this.spark(b.o.position.clone().setY(sea), new THREE.Vector3((Math.random() - 0.5) * 4, 6 + Math.random() * 6, (Math.random() - 0.5) * 4), 0xe8f8ff, 1.2, 0.9, 18);
        if (b.mine && b.o.position.distanceTo(this.pos) < 200) this.beep(300, 100, 0.12, "triangle", 0.03);
      }
      if (done) {
        this.scene.remove(b.o);
        this.balls.splice(i, 1);
      }
    }
  }

  // --- Lock-on -----------------------------------------------------------------------------------

  private lockTarget(): Target | undefined {
    if (!this.lock) return undefined;
    const t = this.targets().find((x) => x.o === this.lock);
    if (!t || t.p.distanceTo(this.pos) > 220) {
      this.lock = undefined;
      return undefined;
    }
    return t;
  }

  private toggleLock() {
    const cf = this.camForward().setY(0).normalize();
    const seen = new Set<THREE.Object3D>();
    const list = this.targets()
      .filter((t) => (t.o === this.serpent?.rig.head || !t.name.includes("Serpent")) && !seen.has(t.o) && seen.add(t.o))
      .map((t) => {
        const to = t.p.clone().sub(this.pos).setY(0), d = to.length();
        return { t, d, score: to.divideScalar(d).dot(cf) - d / 200 };
      })
      .filter((x) => x.d < 180)
      .sort((a, b) => b.score - a.score);
    if (!list.length) {
      this.lock = undefined;
      this.toast("🎯 No ships nearby to lock onto.", 1500);
      return;
    }
    const at = list.findIndex((x) => x.t.o === this.lock);
    const next = at < 0 ? list[0] : list[at + 1];
    if (!next) {
      this.lock = undefined;
      this.toast("🎯 Lock off", 1200);
      this.beep(600, 300, 0.12);
      return;
    }
    this.lock = next.t.o;
    this.beep(900, 1400, 0.1, "square", 0.04);
    this.toast(`🎯 Locked on: <b>${next.t.name}</b>!`, 1500);
  }

  // --- Pirates -----------------------------------------------------------------------------------

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      if (e.dead > 0) {
        e.dead -= dt;
        if (e.dead <= 0 && e.captain < 0) {
          const a = Math.random() * Math.PI * 2;
          e.pos.copy(e.home).add(new THREE.Vector3(Math.cos(a) * 80, 0, Math.sin(a) * 80));
          e.hp = e.max;
          e.rig.visible = true;
        }
        continue;
      }
      if (e.sink > 0) {
        e.sink -= dt;
        e.rig.position.y -= dt * 2.5;
        e.rig.rotation.z += dt * 0.3;
        e.rig.rotation.x += dt * 0.15;
        if (Math.random() < 0.4) this.spark(e.pos.clone().setY(2), new THREE.Vector3(0, 3, 0), 0x6a6a6a, 3, 1);
        if (e.sink <= 0) {
          e.rig.visible = false;
          e.dead = e.captain >= 0 ? 1e9 : 45;
        }
        continue;
      }
      const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = Math.hypot(dx, dz);
      const fight = d < (e.captain >= 0 ? 210 : 150) && e.home.distanceTo(this.pos) < 320 && this.hurtT < 2.5;
      let goal: THREE.Vector3;
      if (fight) {
        // Sail in a circle around you, sideways, so the cannons can shoot.
        const a = Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z) + e.orbit * 0.35;
        goal = this.pos.clone().add(new THREE.Vector3(Math.sin(a) * 50, 0, Math.cos(a) * 50));
        e.cd -= dt;
        if (e.cd <= 0 && d < 120) {
          e.cd = e.captain >= 0 ? 2.2 : 3.6;
          this.enemyVolley(e);
        }
      } else {
        const a = this.now * 0.06 + e.orbit * e.home.x;
        goal = e.home.clone().add(new THREE.Vector3(Math.sin(a) * 85 * e.orbit, 0, Math.cos(a) * 85));
      }
      const want = Math.atan2(goal.x - e.pos.x, goal.z - e.pos.z);
      e.heading += clamp(angleDiff(want, e.heading), -1, 1) * 0.7 * dt;
      e.speed += ((fight ? (e.captain >= 0 ? 11 : 12) : 6) - e.speed) * dt * 0.5;
      e.pos.addScaledVector(this.forward(e.heading), e.speed * dt);
      for (const [x, z, r] of this.islands) {
        const ix = e.pos.x - x, iz = e.pos.z - z, id = Math.hypot(ix, iz), min = r + 6 * e.size;
        if (id < min) {
          e.pos.x = x + (ix / id) * min;
          e.pos.z = z + (iz / id) * min;
          e.heading += 0.6 * dt * e.orbit;
        }
      }
      if (d < 9 * e.size + 3) {
        e.pos.x -= (dx / d) * (9 * e.size + 3 - d);
        e.pos.z -= (dz / d) * (9 * e.size + 3 - d);
      }
      const y = wave(e.pos.x, e.pos.z, this.now);
      e.rig.position.set(e.pos.x, y - 0.3 * e.size, e.pos.z);
      e.rig.rotation.set(Math.sin(this.now * 1.2 + e.home.x) * 0.04, e.heading, Math.sin(this.now + e.home.z) * 0.06);
    }
  }

  private enemyVolley(e: Enemy) {
    const n = e.captain >= 0 ? 4 : 2;
    const right = new THREE.Vector3(Math.cos(e.heading), 0, -Math.sin(e.heading));
    const side = this.pos.clone().sub(e.pos).dot(right) >= 0 ? 1 : -1;
    const t = this.pos.distanceTo(e.pos) / 48;
    const lead = this.forward().multiplyScalar(this.speed * t);
    for (let k = 0; k < n; k++) {
      const from = e.pos.clone().addScaledVector(right, side * 2.5 * e.size).addScaledVector(this.forward(e.heading), (k - n / 2) * 1.6).setY(1.5 * e.size);
      const miss = e.captain >= 0 ? 5 : 7;
      const to = this.pos.clone().add(lead).add(new THREE.Vector3((Math.random() - 0.5) * miss, 1.5, (Math.random() - 0.5) * miss));
      this.fireBall(from, to, false, 1);
      this.burst(from, 0xd8d8d8, 5, 3, 1.6);
    }
    if (e.pos.distanceTo(this.pos) < 160) this.beep(100, 40, 0.3, "sawtooth", 0.05);
  }

  private hitEnemy(e: Enemy, dmg: number, at: THREE.Vector3) {
    e.hp -= dmg;
    this.burst(at, 0xff8a3a, 16, 6, 1.4);
    this.burst(at, 0x9a6a3a, 12, 9, 0.9);
    this.beep(200, 60, 0.2, "sawtooth", 0.06);
    if (e.hp > 0) return;
    e.sink = 3;
    if (this.lock === e.rig) this.lock = undefined;
    const gold = e.captain >= 0 ? 80 : 10;
    this.save.gold += gold;
    this.fanfare();
    if (e.captain >= 0) {
      this.save.captains.push(e.captain);
      const n = this.save.captains.length;
      const c = CAPTAINS[e.captain];
      this.toast(`🏴‍☠️ You beat <b>${c.name}</b>! +${gold} gold and a 🗺️ <b>map piece</b>! (${n}/4)`, 5000);
      if (n >= 4) {
        this.updateFog();
        setTimeout(() => this.toast("🗺️ The map is complete! The storm around <b>Serpent Island</b> (far north) is gone. Something BIG lives there...", 6000), 5200);
        if (!this.serpent && !this.save.won) this.spawnSerpent();
      }
      this.writeSave();
    } else this.toast(`💰 Pirate ship sunk! +${gold} gold`, 1800);
  }

  // --- The Sea Serpent ---------------------------------------------------------------------------

  private spawnSerpent() {
    const rig = buildSerpent(16);
    this.scene.add(rig.head);
    for (const s of rig.segs) this.scene.add(s);
    const start = SERPENT_AT.clone().setY(-12);
    rig.head.position.copy(start);
    for (const s of rig.segs) s.position.copy(start);
    this.serpent = { rig, hp: 240, max: 240, awake: false, th: 0, center: SERPENT_AT.clone(), hist: [start.clone()], up: false, phase: 0, cd: 3, atk: 0, charge: 0, flash: 0 };
  }

  private updateSerpent(dt: number) {
    const s = this.serpent;
    if (!s) return;
    const head = s.rig.head;
    const near = this.pos.distanceTo(SERPENT_AT) < FOG_R;
    if (!s.awake) {
      if (near && !this.fog.visible) {
        s.awake = true;
        s.up = true;
        s.phase = 9;
        s.center.copy(this.pos);
        s.th = Math.atan2(SERPENT_AT.x - this.pos.x, SERPENT_AT.z - this.pos.z);
        this.toast("🐉 <b>THE SEA SERPENT RISES!</b> Blast it with your cannons!", 4500);
        this.beep(80, 30, 1.5, "sawtooth", 0.12);
      } else return;
    }
    if (!near && this.pos.distanceTo(SERPENT_AT) > FOG_R + 120) {
      s.awake = false;
      return;
    }
    if (s.flash > 0) s.flash -= dt;
    head.scale.setScalar(1 + Math.max(0, s.flash));
    s.center.lerp(this.pos, Math.min(1, dt * 0.4));
    s.phase -= dt;
    if (s.phase <= 0) {
      s.up = !s.up;
      s.phase = s.up ? 10 : 3.5;
      if (s.up) {
        s.th += Math.PI * (0.6 + Math.random() * 0.8);
        this.toast("🐉 Here it comes again!", 1500);
      }
    }
    const prev = head.position.clone();
    if (s.charge > 0) {
      // Lunge at your ship!
      s.charge -= dt;
      const to = this.pos.clone().setY(3).sub(head.position);
      head.position.addScaledVector(to.normalize(), 32 * dt);
      if (head.position.distanceTo(this.pos.clone().setY(3)) < 6) {
        this.hurt("🐉 CHOMP! The Sea Serpent bit your ship!");
        this.hurt("");
        s.charge = 0;
      }
      if (s.charge <= 0) s.th = Math.atan2(head.position.x - s.center.x, head.position.z - s.center.z);
    } else {
      s.th += dt * (s.hp < s.max / 2 ? 0.45 : 0.32);
      const R = 48;
      const want = new THREE.Vector3(s.center.x + Math.sin(s.th) * R, s.up ? 6 + Math.sin(this.now * 1.5) * 2 : -14, s.center.z + Math.cos(s.th) * R);
      head.position.lerp(want, Math.min(1, dt * (s.up ? 2 : 1.2)));
    }
    const mv = head.position.clone().sub(prev);
    if (mv.lengthSq() > 0.0001) head.rotation.y = Math.atan2(mv.x, mv.z);
    head.rotation.x = s.charge > 0 ? 0.3 : -0.1;
    s.rig.jaw.rotation.x = 0.2 + Math.max(0, Math.sin(this.now * 3)) * 0.4 + (s.charge > 0 ? 0.5 : 0);
    // The body follows the head's path in humps.
    const last = s.hist[s.hist.length - 1];
    if (last.distanceTo(head.position) > 1.6) {
      s.hist.push(head.position.clone());
      if (s.hist.length > 80) s.hist.shift();
    }
    s.rig.segs.forEach((sg, i) => {
      const h = s.hist[Math.max(0, s.hist.length - 1 - (i + 1) * 2)];
      sg.position.x += (h.x - sg.position.x) * Math.min(1, dt * 8);
      sg.position.z += (h.z - sg.position.z) * Math.min(1, dt * 8);
      const hump = s.up ? Math.sin(i * 0.7 - this.now * 2) * 3 + h.y * 0.5 - 1 : h.y;
      sg.position.y += (hump - sg.position.y) * Math.min(1, dt * 4);
    });
    if (Math.abs(head.position.y - wave(head.position.x, head.position.z, this.now)) < 2 && Math.random() < 0.5) {
      this.spark(head.position.clone().setY(0.5), new THREE.Vector3((Math.random() - 0.5) * 6, 5, (Math.random() - 0.5) * 6), 0xe8f8ff, 1.5, 0.8, 15);
    }
    if (!s.up) return;
    s.cd -= dt;
    if (s.cd > 0 || s.charge > 0) return;
    s.atk++;
    const angry = s.hp < s.max / 2;
    s.cd = angry ? 1.6 : 2.3;
    if (s.atk % 4 === 3) {
      s.charge = 1.6;
      this.toast("🐉 It's charging at you! Turn away!", 1500);
      this.beep(90, 200, 0.6, "sawtooth", 0.1);
      return;
    }
    const n = angry ? 5 : 3;
    for (let k = 0; k < n; k++) {
      const to = this.pos.clone().add(this.forward().multiplyScalar(this.speed * 1.2)).add(new THREE.Vector3((k - (n - 1) / 2) * 6, 1.5, (Math.random() - 0.5) * 6));
      this.fireBall(head.position.clone().add(new THREE.Vector3(0, 0, 0)), to, false, 1);
    }
    this.beep(220, 90, 0.4, "sawtooth", 0.07);
  }

  private hitSerpent(dmg: number, at: THREE.Vector3) {
    const s = this.serpent;
    if (!s) return;
    s.hp -= dmg;
    s.flash = 0.12;
    this.burst(at, 0xff8a3a, 16, 6, 1.4);
    this.burst(at, 0x6affb0, 8, 6, 1);
    this.beep(250, 90, 0.15, "square", 0.04);
    if (s.hp > 0) return;
    const p = s.rig.head.position.clone();
    this.scene.remove(s.rig.head);
    for (const sg of s.rig.segs) {
      this.burst(sg.position, 0x2a9a7a, 12, 8, 1.5);
      this.scene.remove(sg);
    }
    this.serpent = undefined;
    this.lock = undefined;
    for (let k = 0; k < 8; k++) setTimeout(() => this.burst(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 12, Math.random() * 6, (Math.random() - 0.5) * 12)), k % 2 ? 0xffe060 : 0xff6a3a, 40, 12, 2), k * 150);
    // The legendary treasure appears on Serpent Island.
    const chest = buildChest();
    chest.scale.setScalar(3);
    chest.position.copy(SERPENT_AT).setY(4);
    this.scene.add(chest);
    this.save.won = true;
    this.save.gold += 250;
    this.fanfare();
    this.writeSave();
    setTimeout(() => this.showWin(), 2200);
  }

  // --- Treasure and barrels ----------------------------------------------------------------------

  private nearX() {
    return this.xs.find((x) => Math.hypot(x.at.x - this.pos.x, x.at.z - this.pos.z) < 22);
  }

  private dig() {
    const x = this.nearX();
    if (!x) return;
    this.xs.splice(this.xs.indexOf(x), 1);
    this.scene.remove(x.g);
    this.save.treasure.push(x.id);
    const chest = buildChest();
    chest.position.copy(x.at).setY(0);
    this.scene.add(chest);
    const start = this.now;
    const rise = () => {
      const t = Math.min(1, (this.now - start) / 1.2);
      chest.position.y = x.at.y - 1 + t * 1.2;
      chest.rotation.y = t * 6;
      if (t < 1) requestAnimationFrame(rise);
    };
    rise();
    const gold = 40 + x.id * 5;
    this.save.gold += gold;
    this.burst(x.at.clone().setY(3), 0xffe060, 50, 8, 1.4);
    this.fanfare();
    this.toast(`⚓ Arr! Your crew dug up a treasure chest! <b>+${gold} gold</b> (${this.save.treasure.length}/${TREASURE_ISLES.length} treasures)`, 4000);
    this.writeSave();
  }

  private updatePickups(dt: number) {
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      if (Math.hypot(b.g.position.x - this.pos.x, b.g.position.z - this.pos.z) < 6) {
        this.scene.remove(b.g);
        this.barrels.splice(i, 1);
        this.save.taken.push(b.id);
        this.save.gold += 5;
        this.burst(b.g.position.clone().setY(2), 0xffe060, 16, 5, 1);
        this.beep(1500, 2200, 0.1, "sine", 0.05);
        this.toast("🛢️ A barrel of gold! +5", 1200);
      }
    }
    for (const x of this.xs) x.g.scale.setScalar(1 + Math.sin(this.now * 4) * 0.1);
    void dt;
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
      this.spark(at, v, color, size * (0.6 + Math.random() * 0.8), 0.5 + Math.random() * 0.6, 6);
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
      s.vel.multiplyScalar(Math.max(0, 1 - dt * 1.5));
      const t = s.life / s.max;
      s.s.scale.setScalar(s.size * (0.5 + t * 0.5));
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

  private bindInput() {
    const cv = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (!this.playing) return;
      if ((e.code === "KeyP" || e.code === "Escape") && this.ui.win.style.display !== "flex") this.setPaused(!this.paused);
      if (this.paused || e.repeat) return;
      if (e.code === "KeyW" || e.code === "ArrowUp") this.setSail(this.sail + 1);
      if (e.code === "KeyS" || e.code === "ArrowDown") this.setSail(this.sail - 1);
      if (e.code === "KeyE") this.dig();
      if (e.code === "Tab" || e.code === "KeyR" || e.code === "KeyL") this.toggleLock();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouseFire = false;
    });
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("mousedown", (e) => {
      if (!this.playing || this.paused) return;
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
      this.camDist = clamp(this.camDist * Math.exp(clamp(e.deltaY, -100, 100) * 0.0012), 14, 70);
    }, { passive: false });
    document.addEventListener("mousemove", (e) => {
      if (this.paused || !this.playing || document.pointerLockElement !== cv) return;
      this.camYaw -= e.movementX * 0.0025;
      this.camPitch = clamp(this.camPitch + e.movementY * 0.0018, 0.05, 0.75);
      this.mouseIdle = 0;
    });
    let wasLocked = false;
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === cv;
      if (wasLocked && !locked && this.playing && !this.paused) this.setPaused(true);
      wasLocked = locked;
    });
  }

  private setSail(n: number) {
    const s = clamp(n, 0, 3);
    if (s === this.sail) return;
    this.sail = s;
    this.beep(s > 0 ? 300 + s * 100 : 300, s > 0 ? 500 + s * 100 : 150, 0.15, "triangle", 0.05);
    this.toast(["⚓ Sails down: stopping", "⛵ Slow sailing", "⛵⛵ Half speed", "⛵⛵⛵ FULL SPEED!"][s], 1000);
  }

  private setPaused(p: boolean) {
    this.paused = p;
    this.ui.pause.style.display = p ? "flex" : "none";
    this.keys.clear();
    this.mouseFire = false;
    if (p) {
      this.writeSave();
      this.renderPause(false);
      if (document.pointerLockElement) document.exitPointerLock();
    }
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
    const panel = { position: "fixed", padding: "8px 12px", borderRadius: "14px", background: "rgba(40,25,10,0.6)", fontWeight: "900", fontSize: "19px", textShadow: "0 2px 3px rgba(0,0,0,0.6)", pointerEvents: "none" } as Partial<CSSStyleDeclaration>;
    this.ui.stats = this.el("div", { ...panel, top: "12px", left: "12px", lineHeight: "1.6", display: "none" });
    this.ui.goal = this.el("div", { ...panel, top: "12px", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "17px", maxWidth: "46vw", display: "none" });
    this.ui.reload = this.el("div", { ...panel, bottom: "18px", left: "50%", transform: "translateX(-50%)", fontSize: "18px", display: "none" });
    this.ui.boss = this.el("div", { ...panel, bottom: "70px", left: "50%", transform: "translateX(-50%)", width: "min(520px, 80vw)", textAlign: "center", display: "none" });
    this.ui.prompt = this.el("div", { ...panel, bottom: "120px", left: "50%", transform: "translateX(-50%)", fontSize: "21px", display: "none", background: "rgba(255,200,60,0.9)", color: "#3a2a10", textShadow: "none" });
    this.ui.toast = this.el("div", { ...panel, top: "30%", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "22px", maxWidth: "80vw", opacity: "0", transition: "opacity 0.3s", background: "rgba(40,25,10,0.85)" });
    this.ui.flash = this.el("div", { position: "fixed", inset: "0", background: "rgba(255,60,40,0.35)", opacity: "0", pointerEvents: "none" });
    this.ui.marker = this.el("div", { position: "fixed", left: "0", top: "0", transform: "translate(-50%,-50%)", fontSize: "15px", fontWeight: "900", textAlign: "center", display: "none", pointerEvents: "none", textShadow: "0 0 4px #000, 0 0 8px #000" });
    this.ui.lock = this.el("div", { position: "fixed", left: "0", top: "0", display: "none", pointerEvents: "none", textAlign: "center", color: "#ffe040", fontWeight: "900", fontSize: "15px", textShadow: "0 0 4px #000" });
    const rc = document.createElement("canvas");
    rc.width = rc.height = 180;
    Object.assign(rc.style, { position: "fixed", top: "12px", right: "12px", width: "180px", height: "180px", borderRadius: "50%", border: "5px solid #c89a5a", background: "rgba(30,90,150,0.7)", display: "none", pointerEvents: "none" });
    document.body.appendChild(rc);
    this.ui.radar = rc;
    this.radar = rc.getContext("2d")!;

    this.ui.title = this.el("div", { position: "fixed", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "linear-gradient(rgba(20,40,80,0.15), rgba(20,30,60,0.6))", textAlign: "center" });
    this.renderTitle();
    this.ui.pause = this.el("div", { position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "center", background: "rgba(10,20,40,0.5)" });
    this.ui.win = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "rgba(200,140,40,0.45)", textAlign: "center" });
  }

  private renderTitle() {
    const t = this.ui.title;
    t.innerHTML = "";
    this.el("div", { fontSize: "74px", fontWeight: "900", textShadow: "0 4px 12px rgba(0,0,0,0.7)" }, "🏴‍☠️ Pirate Seas", t);
    const started = this.save.gold > 0 || this.save.captains.length > 0;
    this.el("div", { fontSize: "21px", maxWidth: "660px", textShadow: "0 2px 4px #000" }, started
      ? `Welcome back, Captain! You have <b>${this.save.captains.length}/4</b> 🗺️ map pieces and <b>${this.save.gold}</b> 💰 gold.`
      : "Ahoy, Captain! Sail your ship, dig up treasure, and beat the <b>4 pirate captains</b> to get 4 map pieces. Then find <b>Serpent Island</b> and defeat the giant <b>Sea Serpent</b>!", t);
    this.el("div", { fontSize: "16px", lineHeight: "1.7", background: "rgba(0,0,0,0.45)", padding: "10px 18px", borderRadius: "14px" },
      "⛵ <b>W</b> raise sails (faster) · <b>S</b> lower sails (slower) · <b>A/D</b> steer · <b>Shift</b> wind gust<br>🖱️ <b>Mouse</b> aims (click to grab it) · 💣 <b>Click</b>, <b>Space</b> or <b>F</b> fire cannons · move the mouse up and down to shoot closer or farther<br>🎯 <b>Tab</b>, <b>R</b> or <b>middle mouse</b> lock on · ⚓ <b>E</b> dig up treasure at a red X · ⏸️ <b>Esc</b> or <b>P</b> pause", t);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", t);
    this.button(row, started ? "▶️ Continue" : "▶️ Set sail!", () => this.start(), "#c8502a").style.fontSize = "28px";
    this.button(row, "🛒 Shipyard", () => {
      this.ui.title.style.display = "none";
      this.ui.pause.style.display = "flex";
      this.renderPause(true);
    }, "#c8902a").style.fontSize = "22px";
    this.button(row, "🏠 All games", () => (location.search = ""), "#4a7ae8");
    this.el("div", { fontSize: "14px", opacity: "0.85", marginTop: "6px" }, `🔖 ${VERSION}`, t);
  }

  private start() {
    this.playing = true;
    this.ui.title.style.display = "none";
    for (const k of ["stats", "goal", "reload", "radar"]) this.ui[k].style.display = "block";
    this.renderer.domElement.requestPointerLock?.();
    this.beep(400, 800, 0.2);
    this.toast(this.save.captains.length ? "⛵ Welcome back, Captain!" : "⛵ Press <b>W</b> to raise the sails, then follow the arrow to your first pirate captain!", 5000);
  }

  private goTitle() {
    this.writeSave();
    this.paused = false;
    this.playing = false;
    this.ui.pause.style.display = "none";
    for (const k of ["stats", "goal", "reload", "radar", "boss", "marker", "lock", "prompt"]) this.ui[k].style.display = "none";
    this.aimRing.visible = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.renderTitle();
    this.ui.title.style.display = "flex";
  }

  private renderPause(fromTitle: boolean) {
    const p = this.ui.pause;
    p.innerHTML = "";
    const box = this.el("div", { width: "min(780px, 94vw)", maxHeight: "90vh", overflowY: "auto", padding: "20px", borderRadius: "22px", background: "rgba(60,38,18,0.96)", display: "flex", flexDirection: "column", gap: "12px", border: "4px solid #e8c060" }, "", p);
    this.el("div", { fontSize: "32px", fontWeight: "900", textAlign: "center" }, `${fromTitle ? "🛒 Shipyard" : "⏸️ Paused"} · 💰 ${this.save.gold} · 🗺️ ${this.save.captains.length}/4`, box);
    const top = this.el("div", { display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }, "", box);
    const saveBtn = this.button(top, "💾 Save", () => {
      this.writeSave();
      saveBtn.innerHTML = "✅ Saved!";
      setTimeout(() => (saveBtn.innerHTML = "💾 Save"), 1500);
    }, "#2a8a8a");
    if (fromTitle) {
      this.button(top, "⬅️ Back", () => {
        this.ui.pause.style.display = "none";
        this.renderTitle();
        this.ui.title.style.display = "flex";
      }, "#3a9a6a");
      this.button(top, "▶️ Set sail!", () => {
        this.ui.pause.style.display = "none";
        this.start();
      }, "#c8502a");
    } else {
      this.button(top, "▶️ Keep sailing", () => {
        this.setPaused(false);
        this.renderer.domElement.requestPointerLock?.();
      }, "#3a9a6a");
      this.button(top, "🏠 Title screen", () => this.goTitle(), "#c86ae8");
      this.button(top, "🚪 All games", () => {
        this.writeSave();
        location.search = "";
      }, "#4a7ae8");
    }
    const again = () => this.renderPause(fromTitle);

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🏴‍☠️ Pirate Captains", box);
    const cs = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "6px" }, "", box);
    CAPTAINS.forEach((c, i) => {
      const done = this.save.captains.includes(i);
      this.el("div", { padding: "8px", borderRadius: "10px", background: done ? "rgba(60,160,90,0.5)" : "rgba(255,255,255,0.08)", fontSize: "14px" }, `${done ? "✅" : "⚔️"} <b>${c.emoji} ${c.name}</b><br>${done ? "Beaten! You got a map piece." : `Sails near ${c.isle}`}`, cs);
    });
    this.el("div", { padding: "8px", borderRadius: "10px", background: this.save.won ? "rgba(60,160,90,0.5)" : "rgba(255,255,255,0.08)", fontSize: "14px" },
      `${this.save.won ? "✅" : this.save.captains.length >= 4 ? "🐉" : "🔒"} <b>🐉 The Sea Serpent</b> at Serpent Island<br>${this.save.won ? "You beat it!" : this.save.captains.length >= 4 ? "Sail far north and defeat it!" : "Get all 4 map pieces first"}`, box);
    this.el("div", { fontSize: "15px" }, `⚓ Treasures dug up: <b>${this.save.treasure.length}/${TREASURE_ISLES.length}</b> (look for red X's on small islands)`, box);

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🛒 Upgrades", box);
    const ups = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px" }, "", box);
    for (const u of UPGRADES) {
      const lv = this.lv(u.id), max = lv >= u.costs.length, cost = u.costs[lv];
      this.button(ups, `${u.emoji} ${u.name} <span style="opacity:0.8">${"●".repeat(lv)}${"○".repeat(u.costs.length - lv)}</span><br><small>${u.what}</small><br>${max ? "✅ MAX" : `💰 ${cost}`}`, () => {
        this.save.gold -= cost;
        this.save.upg[u.id] = lv + 1;
        if (u.id === "hull") this.hearts += 3;
        this.fanfare();
        this.writeSave();
        again();
      }, "#c8783a", max || this.save.gold < cost).style.fontSize = "15px";
    }

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🎨 Ship paint", box);
    const pt = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "8px" }, "", box);
    PAINTS.forEach((s, i) => {
      const owned = this.save.owned.includes(i), on = this.save.paint === i;
      const b = this.button(pt, `${s.emoji} ${s.name}<br><small>${on ? "✅ On" : owned ? "Tap to use" : `💰 ${s.cost}`}</small>`, () => {
        if (!owned) {
          this.save.gold -= s.cost;
          this.save.owned.push(i);
        }
        this.save.paint = i;
        this.makeShip();
        this.writeSave();
        again();
      }, `#${s.hull.toString(16).padStart(6, "0")}`, !owned && this.save.gold < s.cost);
      b.style.fontSize = "15px";
      if (on) b.style.outline = "4px solid #ffe060";
    });
    this.el("div", { fontSize: "15px", opacity: "0.85", lineHeight: "1.6" }, "❤️ Sail near your home port to fix your ship. 💰 Get gold from barrels, treasure, and pirate ships you sink.", box);
  }

  private showWin() {
    const w = this.ui.win;
    w.style.display = "flex";
    w.innerHTML = "";
    if (document.pointerLockElement) document.exitPointerLock();
    this.paused = true;
    this.el("div", { fontSize: "60px", fontWeight: "900", textShadow: "0 4px 12px #000" }, "🎉 YOU'RE THE PIRATE KING! 🎉", w);
    this.el("div", { fontSize: "24px", maxWidth: "640px", textShadow: "0 2px 4px #000" }, "You beat all 4 pirate captains and the giant Sea Serpent, and found the legendary treasure! 🏴‍☠️💰<br>+250 gold!", w);
    this.button(w, "⛵ Keep sailing", () => {
      w.style.display = "none";
      this.paused = false;
      this.renderer.domElement.requestPointerLock?.();
    }, "#c8502a").style.fontSize = "24px";
  }

  private toastT?: number;
  private toast(msg: string, ms = 3500) {
    if (!msg) return;
    this.ui.toast.innerHTML = msg;
    this.ui.toast.style.opacity = "1";
    clearTimeout(this.toastT);
    this.toastT = window.setTimeout(() => (this.ui.toast.style.opacity = "0"), ms);
  }

  private flashScreen() {
    this.ui.flash.style.transition = "none";
    this.ui.flash.style.opacity = "1";
    requestAnimationFrame(() => {
      this.ui.flash.style.transition = "opacity 0.5s";
      this.ui.flash.style.opacity = "0";
    });
  }

  private nextGoal(): { at: THREE.Vector3; label: string; text: string } | undefined {
    const s = this.save;
    if (s.won) return undefined;
    if (s.captains.length >= 4) return { at: this.serpent?.awake ? this.serpent.rig.head.position : SERPENT_AT, label: "🐉 Serpent Island", text: "Sail to <b>Serpent Island</b> and defeat the <b>Sea Serpent</b>!" };
    let best: { at: THREE.Vector3; label: string; text: string } | undefined, bd = Infinity;
    CAPTAINS.forEach((c, i) => {
      if (s.captains.includes(i)) return;
      const e = this.enemies.find((x) => x.captain === i && x.dead <= 0);
      const at = e && e.pos.distanceTo(this.pos) < 300 ? e.pos : new THREE.Vector3(c.at[0], 0, c.at[1]);
      const d = at.distanceTo(this.pos);
      if (d < bd) {
        bd = d;
        best = { at, label: `${c.emoji} ${c.isle}`, text: `Sink <b>${c.name}</b>'s big ship near ${c.isle}! (🗺️ ${s.captains.length}/4)` };
      }
    });
    return best;
  }

  private updateHud() {
    const max = this.maxHearts(), h = Math.max(0, this.hearts);
    this.ui.stats.innerHTML = `❤️ ${h}/${max} <span style="display:inline-block;width:120px;height:12px;border-radius:6px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${(h / max) * 100}%;background:linear-gradient(90deg,#ff3a5a,#ff8aa0)"></span></span><br>💰 ${this.save.gold} &nbsp; 🗺️ ${this.save.captains.length}/4<br>⛵ Sails: ${"▮".repeat(this.sail)}${"▯".repeat(3 - this.sail)} <small>(W/S)</small><br>💨 Gust <span style="display:inline-block;width:80px;height:10px;border-radius:5px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${this.gust}%;background:#bfe8ff"></span></span>`;
    this.ui.reload.innerHTML = this.reload > 0 ? `💣 Reloading... <span style="display:inline-block;width:100px;height:10px;border-radius:5px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${100 - (this.reload / (1.4 * [1, 0.78, 0.6][this.lv("reload")])) * 100}%;background:#ffb040"></span></span>` : "💣 Cannons ready! <small>(Click or Space)</small>";
    const x = this.nearX();
    this.ui.prompt.style.display = x ? "block" : "none";
    this.ui.prompt.innerHTML = "⚓ Press <b>E</b> to dig up the treasure!";
    const s = this.serpent;
    const cap = this.enemies.find((e) => e.captain >= 0 && e.dead <= 0 && e.sink <= 0 && e.pos.distanceTo(this.pos) < 200);
    if (s?.awake) {
      this.ui.boss.style.display = "block";
      this.ui.boss.innerHTML = `🐉 THE SEA SERPENT<div style="margin-top:6px;height:16px;border-radius:8px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden"><div style="height:100%;width:${(s.hp / s.max) * 100}%;background:linear-gradient(90deg,#2a9a7a,#8aff6a)"></div></div>`;
    } else if (cap) {
      this.ui.boss.style.display = "block";
      this.ui.boss.innerHTML = `${cap.name}<div style="margin-top:6px;height:16px;border-radius:8px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden"><div style="height:100%;width:${(cap.hp / cap.max) * 100}%;background:linear-gradient(90deg,#c8302a,#ff8a5a)"></div></div>`;
    } else this.ui.boss.style.display = "none";

    const g = this.nextGoal();
    if (g) {
      this.ui.goal.innerHTML = `🎯 ${g.text}`;
      const d = Math.round(Math.hypot(g.at.x - this.pos.x, g.at.z - this.pos.z));
      const v = g.at.clone().setY(Math.max(8, g.at.y)).project(this.camera);
      let x2 = v.x, y2 = v.y;
      const behind = v.z > 1;
      if (behind) {
        x2 = -x2;
        y2 = -y2;
      }
      const edge = behind || Math.abs(x2) > 0.92 || Math.abs(y2) > 0.85;
      if (edge) {
        const sc = Math.max(Math.abs(x2) / 0.92, Math.abs(y2) / 0.85, 0.0001);
        x2 /= sc;
        y2 /= sc;
      }
      const m = this.ui.marker;
      m.style.display = d < 30 ? "none" : "block";
      m.style.left = `${(x2 * 0.5 + 0.5) * window.innerWidth}px`;
      m.style.top = `${(-y2 * 0.5 + 0.5) * window.innerHeight}px`;
      m.innerHTML = `<div style="font-size:26px;display:inline-block;transform:rotate(${edge ? Math.atan2(-y2, x2) : 0}rad)">${edge ? "➤" : "⬇️"}</div><br>${g.label}<br>${d} m`;
    } else {
      this.ui.goal.innerHTML = "🎉 You're the Pirate King! Sail around and have fun!";
      this.ui.marker.style.display = "none";
    }
    this.drawLock();
    this.drawRadar(g?.at);
  }

  private drawLock() {
    const t = this.lockTarget(), el = this.ui.lock;
    if (!t) {
      el.style.display = "none";
      return;
    }
    const v = t.p.clone().project(this.camera);
    if (v.z > 1) {
      el.style.display = "none";
      return;
    }
    const d = Math.round(t.p.distanceTo(this.pos));
    const size = clamp(2500 / Math.max(d, 1), 50, 150);
    el.style.display = "block";
    el.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
    el.style.transform = `translate(-50%, -${size / 2 + 4}px)`;
    el.innerHTML = `<div style="width:${size}px;height:${size}px;margin:auto;border:4px dashed #ffe040;border-radius:50%;transform:rotate(${(this.now * 90) % 360}deg);box-shadow:0 0 10px #ffe040"></div>🎯 ${t.name}${t.hp ? ` · ❤️ ${t.hp()}` : ""}<br>${d} m`;
  }

  private drawRadar(goal?: THREE.Vector3) {
    const c = this.radar, S = 180, R = 86, range = 700;
    c.clearRect(0, 0, S, S);
    const cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw);
    const toRadar = (x: number, z: number): [number, number] => {
      const dx = x - this.pos.x, dz = z - this.pos.z;
      let rx = -(dx * cy - dz * sy), ry = -(dx * sy + dz * cy);
      const d = Math.hypot(rx, ry) / range * R;
      if (d > R) {
        rx *= R / d;
        ry *= R / d;
      } else {
        rx *= R / range;
        ry *= R / range;
      }
      return [S / 2 + rx, S / 2 + ry];
    };
    const dot = (x: number, z: number, r: number, col: string) => {
      const [px, py] = toRadar(x, z);
      c.fillStyle = col;
      c.beginPath();
      c.arc(px, py, r, 0, Math.PI * 2);
      c.fill();
    };
    for (const [x, z, r] of this.islands) if (r > 8) dot(x, z, Math.max(2.5, (r / range) * R), "#f4d89a");
    dot(SERPENT_AT.x, SERPENT_AT.z, 4, this.fog.visible ? "#5a5a7a" : "#2a9a7a");
    for (const x of this.xs) {
      const [px, py] = toRadar(x.at.x, x.at.z);
      c.fillStyle = "#ff3a3a";
      c.font = "bold 12px sans-serif";
      c.fillText("✕", px - 4, py + 4);
    }
    for (const e of this.enemies) if (e.dead <= 0 && e.sink <= 0) dot(e.pos.x, e.pos.z, e.captain >= 0 ? 4 : 2.5, e.captain >= 0 ? "#ff2a2a" : "#ff8a5a");
    if (this.serpent?.awake) dot(this.serpent.rig.head.position.x, this.serpent.rig.head.position.z, 5, "#6aff8a");
    if (goal) dot(goal.x, goal.z, 4, "#ffe040");
    c.fillStyle = "#ffffff";
    c.beginPath();
    const a = angleDiff(this.heading, this.camYaw);
    c.save();
    c.translate(S / 2, S / 2);
    c.rotate(-a);
    c.moveTo(0, -8);
    c.lineTo(5, 6);
    c.lineTo(-5, 6);
    c.closePath();
    c.fill();
    c.restore();
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
