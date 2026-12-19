// Star Rangers: fly your own spaceship around a little solar system. Each planet has a mission that wins
// a Star Shard. Get 5 shards to find the Alien Mothership, and beat it to save the galaxy!

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";
import {
  buildAstronaut, buildCrystal, buildFighter, buildMothership, buildRing, buildSaucer, buildShip, buildStation, buildWarship,
  SHIP_KINDS, SHIP_PAINTS, SPARK_TEX, type BigShipRig, type ShipKind, type ShipRig,
} from "./models";

const SAVE_KEY = "star-rangers-v1";
const VERSION = "Version 1.2";
/** How big your ship is. */
const SHIP_SIZE = 1.8;
const SAUCER_SIZE = 2.7;
const FIGHTER_SIZE = 2.4;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function hash3(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise3(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm3 = (x: number, y: number, z: number) => noise3(x, y, z) * 0.55 + noise3(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3 + 9, z * 4.3) * 0.15;
/** The closest distance from point c to the line from a to b. */
function segDist(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const ab = b.clone().sub(a), l2 = ab.lengthSq();
  const t = l2 > 0 ? clamp(c.clone().sub(a).dot(ab) / l2, 0, 1) : 0;
  return a.clone().addScaledVector(ab, t).distanceTo(c);
}

// --- The solar system --------------------------------------------------------------------------

type MissionId = "rocks" | "saucers" | "rings" | "rescue" | "warship" | "mother";
interface PlanetDef { name: string; emoji: string; pos: [number, number, number]; r: number; colors: [number, number, number]; bands?: boolean; rings?: number; atmo: number; mission: MissionId; task: string }

const PLANETS: PlanetDef[] = [
  { name: "Moonie", emoji: "🌙", pos: [0, 60, -750], r: 90, colors: [0x8a8a98, 0xb8b8c8, 0xe0e0ea], atmo: 0xc8d8ff, mission: "rocks", task: "Blast the 8 glowing moon rocks" },
  { name: "Blaze", emoji: "🌋", pos: [950, -90, -420], r: 140, colors: [0x3a1a1a, 0xc8401a, 0xffb030], atmo: 0xff6a30, mission: "saucers", task: "Destroy the 6 alien saucers guarding Blaze" },
  { name: "Frostia", emoji: "❄️", pos: [-900, 130, -320], r: 120, colors: [0x6ab0e8, 0xc8e8ff, 0xffffff], atmo: 0xa8e0ff, mission: "rings", task: "Fly through all 10 rings around Frostia in 50 seconds" },
  { name: "Jungla", emoji: "🌴", pos: [-650, -110, 780], r: 150, colors: [0x2a6ad8, 0x3aa848, 0x8ad850], atmo: 0x8affb0, mission: "rescue", task: "Rescue the 4 lost astronauts near Jungla" },
  { name: "Ringo", emoji: "🪐", pos: [760, 160, 840], r: 210, colors: [0xc89a6a, 0xe8c890, 0xf8e8c0], bands: true, rings: 0xe8d0a0, atmo: 0xffe0b0, mission: "warship", task: "Destroy the Alien Warship's 4 glowing cores" },
  { name: "Darkstar", emoji: "👾", pos: [0, 320, 1500], r: 160, colors: [0x1a1030, 0x4a2a7a, 0xb04ae8], atmo: 0xc040ff, mission: "mother", task: "Destroy the Alien Mothership's 3 cores!" },
];

// --- Saving and upgrades ------------------------------------------------------------------------

const UPGRADES = [
  { id: "engine", name: "Turbo Engine", emoji: "🔥", what: "Fly 12% faster", costs: [50, 100, 170] },
  { id: "power", name: "Mega Lasers", emoji: "💥", what: "Lasers do more damage", costs: [70, 150] },
  { id: "rapid", name: "Rapid Fire", emoji: "⚡", what: "Shoot faster", costs: [60, 130] },
  { id: "armor", name: "Shield Plates", emoji: "🛡️", what: "+2 hearts", costs: [50, 100, 160] },
  { id: "magnet", name: "Crystal Magnet", emoji: "🧲", what: "Pull in crystals from farther away", costs: [40, 90] },
  { id: "battery", name: "Big Battery", emoji: "🔋", what: "Boost for longer", costs: [50, 110] },
] as const;
type UpId = (typeof UPGRADES)[number]["id"];

type TeamMode = "together" | "split";
/** Where your teammates fly when you're together: [right, up, forward], in ship lengths. */
const SLOTS: Array<[number, number, number]> = [[-1.2, 0.25, -0.9], [1.2, 0.25, -0.9], [0, 0.9, -1.8]];
interface Wing { ki: number; rig: ShipRig; vel: THREE.Vector3; cd: number; mode: TeamMode; target?: THREE.Object3D; slot: number; rollT: number; label: HTMLElement; sayT: number; said: string }

interface Save {
  crystals: number;
  shards: MissionId[];
  upg: Partial<Record<UpId, number>>;
  paint: number;
  kind: number;
  owned: number[];
  rocks: number[];
  saucers: number[];
  rescued: number[];
  cores: number[];
  won: boolean;
  taken: number[];
  team: TeamMode;
  pos?: [number, number, number, number, number];
}
const freshSave = (): Save => ({ crystals: 0, shards: [], upg: {}, paint: 0, kind: 0, owned: [0], rocks: [], saucers: [], rescued: [], cores: [], won: false, taken: [], team: "together" });

// --- Things in space ------------------------------------------------------------------------------

interface Saucer { id: number; g: THREE.Group; center: THREE.Vector3; orbit: number; a: number; tilt: number; hp: number; cd: number; mission: boolean; flash: number }
interface Fighter { g: THREE.Group; vel: THREE.Vector3; hp: number; cd: number; side: number }
interface Rock { id: number; m: THREE.Mesh; center: THREE.Vector3; orbit: number; a: number; hp: number }
interface Shot { o: THREE.Object3D; vel: THREE.Vector3; life: number; dmg: number; lock?: THREE.Object3D }
interface Gem { id: number; m: THREE.Mesh; base: THREE.Vector3 }
interface Loose { o: THREE.Object3D; vel: THREE.Vector3; life: number; heart: boolean }
interface Spark { s: THREE.Sprite; vel: THREE.Vector3; life: number; max: number; size: number }
interface Target { o: THREE.Object3D; name: string; p: THREE.Vector3; r: number; hit: (dmg: number, at: THREE.Vector3) => void }
interface Boss { rig: BigShipRig; hp: number[]; a: number; cd: number; spawnT: number; kind: "warship" | "mother" }

export class SpaceGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(65, 1, 0.5, 12000);
  private sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  private save: Save = freshSave();

  // You.
  private rig!: ShipRig;
  private pos = new THREE.Vector3(0, 0, -60);
  private yaw = Math.PI;
  private pitch = 0;
  private roll = 0;
  private speed = 0;
  private energy = 100;
  private hearts = 12;
  private hurtT = 0;
  private fireCd = 0;
  private gunSide = 1;
  private rollT = 0;
  private rollDir = 1;
  private rollCd = 0;
  private turnSmooth = 0;
  private boosting = false;
  private mouseIdle = 9;
  private healT = 0;

  // The world.
  private planets: Array<{ def: PlanetDef; pos: THREE.Vector3; mesh: THREE.Mesh }> = [];
  private station!: THREE.Group;
  private belt: THREE.Vector3[] = [];
  private beltSize: number[] = [];
  private saucers: Saucer[] = [];
  private fighters: Fighter[] = [];
  private rocks: Rock[] = [];
  private astronauts: Array<{ id: number; g: THREE.Group }> = [];
  private rings: THREE.Mesh[] = [];
  private race?: { next: number; t: number };
  private boss?: Boss;
  private lasers: Shot[] = [];
  private plasma: Shot[] = [];
  private gems: Gem[] = [];
  private loose: Loose[] = [];
  private sparks: Spark[] = [];
  private sparkIdx = 0;
  private fighterT = 12;
  private crystalModel = buildCrystal();
  private plasmaGeo = new THREE.SphereGeometry(0.9, 10, 8);
  private plasmaMat = glow(0xd040ff);

  // Controls and screens.
  private keys = new Set<string>();
  private mouseFire = false;
  private freeLook = false;
  private lock?: THREE.Object3D;
  private team: Wing[] = [];
  private chatOpen = false;
  private chatLog: string[] = [];
  private chatLogT = 0;
  private lookYaw = 0;
  private lookPitch = 0;
  private camDist = 26;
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
    document.title = "Star Rangers";

    this.loadSave();
    this.buildWorld();
    this.makeShip();
    this.buildUi();
    this.buildTeam();
    this.bindInput();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pagehide", () => this.writeSave());
    window.addEventListener("beforeunload", () => this.writeSave());
    document.addEventListener("visibilitychange", () => document.hidden && this.writeSave());
    setInterval(() => this.playing && this.writeSave(), 10000);
    requestAnimationFrame(() => this.frame());
  }

  // --- Building space -----------------------------------------------------------------------------

  private buildWorld() {
    const s = this.scene;
    // A deep space sky with soft nebula clouds.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(9000, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `varying vec3 vP;
          void main(){
            vec3 c = mix(vec3(0.02, 0.02, 0.07), vec3(0.06, 0.03, 0.14), vP.y * 0.5 + 0.5);
            float n = sin(vP.x * 4.0 + sin(vP.y * 3.0)) * sin(vP.z * 3.5 + vP.x * 2.0) * 0.5 + 0.5;
            float m = sin(vP.y * 5.0 + vP.z * 2.0) * sin(vP.x * 2.5 - vP.z * 4.0) * 0.5 + 0.5;
            c += vec3(0.35, 0.1, 0.45) * pow(n, 4.0) * 0.5 + vec3(0.05, 0.2, 0.4) * pow(m, 4.0) * 0.45;
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    sky.name = "sky";
    s.add(sky);
    const r = rng(9);
    const sp = new Float32Array(4000 * 3), sc = new Float32Array(4000 * 3);
    for (let i = 0; i < 4000; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(8000);
      sp.set([v.x, v.y, v.z], i * 3);
      const c = new THREE.Color().setHSL(0.55 + r() * 0.2, 0.5, 0.75 + r() * 0.25);
      sc.set([c.r, c.g, c.b], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    sg.setAttribute("color", new THREE.BufferAttribute(sc, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false }));
    stars.name = "stars";
    s.add(stars);

    // The sun.
    const sunPos = new THREE.Vector3(4000, 900, -2500);
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), glow(0xfff0b0));
    sunBall.position.copy(sunPos);
    s.add(sunBall);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, color: 0xffc860, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    halo.scale.setScalar(2600);
    halo.position.copy(sunPos);
    s.add(halo);
    this.sun.position.copy(sunPos);
    s.add(this.sun, new THREE.HemisphereLight(0x8a9ad8, 0x2a1a3a, 0.55), new THREE.AmbientLight(0x404060, 0.4));

    // Planets with smooth hills and colors.
    for (const def of PLANETS) {
      const geo = new THREE.IcosahedronGeometry(def.r, 5);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const cols = new Float32Array(pos.count * 3);
      const ca = new THREE.Color(def.colors[0]), cb = new THREE.Color(def.colors[1]), cc = new THREE.Color(def.colors[2]), c = new THREE.Color();
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).normalize();
        let n: number;
        if (def.bands) n = 0.5 + 0.5 * Math.sin(v.y * 14 + fbm3(v.x * 2, v.y * 2, v.z * 2) * 3);
        else n = fbm3(v.x * 2.4 + 7, v.y * 2.4, v.z * 2.4);
        const h = def.bands ? 1 : 1 + (n - 0.5) * 0.06;
        pos.setXYZ(i, v.x * def.r * h, v.y * def.r * h, v.z * def.r * h);
        if (n < 0.45) c.copy(ca).lerp(cb, n / 0.45);
        else c.copy(cb).lerp(cc, (n - 0.45) / 0.55);
        cols.set([c.r, c.g, c.b], i * 3);
      }
      geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
      mesh.position.set(...def.pos);
      s.add(mesh);
      const atmo = new THREE.Mesh(new THREE.SphereGeometry(def.r * 1.08, 32, 16), new THREE.MeshBasicMaterial({ color: def.atmo, transparent: true, opacity: 0.16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      mesh.add(atmo);
      if (def.rings) {
        const rg = new THREE.Mesh(new THREE.RingGeometry(def.r * 1.35, def.r * 2.0, 64), new THREE.MeshLambertMaterial({ color: def.rings, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
        rg.rotation.x = -Math.PI / 2 + 0.3;
        mesh.add(rg);
      }
      this.planets.push({ def, pos: mesh.position, mesh });
    }

    // Home: the space station.
    this.station = bake(buildStation());
    s.add(this.station);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 8), glow(0x6affb0));
    beacon.position.set(0, 18, 0);
    beacon.name = "beacon";
    s.add(beacon);

    // An asteroid belt around the station.
    const rockGeo = new THREE.DodecahedronGeometry(1, 1);
    const rp = rockGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rp.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(rp, i);
      v.multiplyScalar(0.8 + noise3(v.x * 2, v.y * 2, v.z * 2) * 0.45);
      rp.setXYZ(i, v.x, v.y, v.z);
    }
    rockGeo.computeVertexNormals();
    const belt = new THREE.InstancedMesh(rockGeo, toon(0x8a7a6a), 420);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < 420; i++) {
      const a = r() * Math.PI * 2, d = 380 + r() * 160, size = 3 + r() * 10;
      const p = new THREE.Vector3(Math.cos(a) * d, (r() - 0.5) * 50, Math.sin(a) * d);
      q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
      belt.setMatrixAt(i, m4.compose(p, q, new THREE.Vector3(size, size * (0.7 + r() * 0.4), size)));
      this.belt.push(p);
      this.beltSize.push(size);
    }
    s.add(belt);

    // Mission things.
    const moon = this.planets[0], blaze = this.planets[1], frost = this.planets[2], jungle = this.planets[3];
    const rr = rng(21);
    for (let id = 0; id < 8; id++) {
      if (this.save.rocks.includes(id)) continue;
      const m = new THREE.Mesh(rockGeo, toon(0xb06aff, { emissive: 0x8a3ae8, emissiveIntensity: 0.6 }));
      m.scale.setScalar(6);
      s.add(m);
      this.rocks.push({ id, m, center: moon.pos, orbit: moon.def.r + 35 + rr() * 30, a: (id / 8) * Math.PI * 2, hp: 3 });
    }
    for (let id = 0; id < 6; id++) {
      if (this.save.saucers.includes(id)) continue;
      this.addSaucer(id, blaze.pos, blaze.def.r + 50 + rr() * 50, true);
    }
    // Extra saucers flying around the other planets, just to make things exciting.
    [0, 2, 3, 4].forEach((pi, k) => {
      for (let j = 0; j < 2; j++) this.addSaucer(100 + k * 2 + j, this.planets[pi].pos, this.planets[pi].def.r + 70 + rr() * 60, false);
    });
    for (let id = 0; id < 4; id++) {
      if (this.save.rescued.includes(id)) continue;
      const g = bake(buildAstronaut());
      const dir = new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize();
      g.position.copy(jungle.pos).addScaledVector(dir, jungle.def.r + 30 + rr() * 40);
      g.scale.setScalar(2.2);
      s.add(g);
      this.astronauts.push({ id, g });
    }
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const ring = buildRing();
      ring.material = (ring.material as THREE.Material).clone();
      const p = frost.pos.clone().add(new THREE.Vector3(Math.cos(a) * (frost.def.r + 70), Math.sin(a * 2) * 40, Math.sin(a) * (frost.def.r + 70)));
      ring.position.copy(p);
      const nx = (k + 1) / 10 * Math.PI * 2;
      ring.lookAt(frost.pos.clone().add(new THREE.Vector3(Math.cos(nx) * (frost.def.r + 70), Math.sin(nx * 2) * 40, Math.sin(nx) * (frost.def.r + 70))));
      s.add(ring);
      this.rings.push(ring);
    }
    this.showRings();

    // Crystals to collect: clouds of them near every planet, and some in the asteroid belt.
    const gr = rng(33);
    let id = 0;
    const addGem = (p: THREE.Vector3) => {
      const k = id++;
      if (this.save.taken.includes(k)) return;
      const m = this.crystalModel.clone();
      m.position.copy(p);
      s.add(m);
      this.gems.push({ id: k, m, base: p.clone() });
    };
    for (const pl of this.planets) {
      for (let c = 0; c < 5; c++) {
        const dir = new THREE.Vector3(gr() - 0.5, gr() - 0.5, gr() - 0.5).normalize();
        const center = pl.pos.clone().addScaledVector(dir, pl.def.r + 40 + gr() * 80);
        for (let k = 0; k < 5; k++) addGem(center.clone().add(new THREE.Vector3(Math.sin(k) * 8, k * 3 - 6, Math.cos(k) * 8)));
      }
    }
    for (let k = 0; k < 40; k++) {
      const a = gr() * Math.PI * 2, d = 350 + gr() * 200;
      addGem(new THREE.Vector3(Math.cos(a) * d, (gr() - 0.5) * 60, Math.sin(a) * d));
    }

    for (let i = 0; i < 500; i++) {
      const sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp2.visible = false;
      s.add(sp2);
      this.sparks.push({ s: sp2, vel: new THREE.Vector3(), life: 0, max: 1, size: 1 });
    }

    if (!this.save.shards.includes("warship")) this.spawnBoss("warship");
    if (this.save.shards.length >= 5 && !this.save.shards.includes("mother")) this.spawnBoss("mother");
  }

  private addSaucer(id: number, center: THREE.Vector3, orbit: number, mission: boolean) {
    const g = bake(buildSaucer(mission ? 0xc87a5a : 0x9a8ac8));
    g.scale.setScalar(SAUCER_SIZE);
    this.scene.add(g);
    this.saucers.push({ id, g, center, orbit, a: Math.random() * Math.PI * 2, tilt: (Math.random() - 0.5) * 0.8, hp: 4, cd: 2 + Math.random() * 2, mission, flash: 0 });
  }

  private kind(): ShipKind {
    return SHIP_KINDS[this.save.kind] ?? SHIP_KINDS[0];
  }

  private makeShip() {
    if (this.rig) this.scene.remove(this.rig.root);
    this.rig = buildShip(SHIP_PAINTS[this.save.paint] ?? SHIP_PAINTS[0], this.kind());
    this.rig.root.rotation.order = "YXZ";
    this.rig.root.scale.setScalar(SHIP_SIZE);
    this.scene.add(this.rig.root);
  }

  /** Switch to a different ship. */
  private switchShip(i: number) {
    if (i === this.save.kind || !SHIP_KINDS[i]) return;
    this.save.kind = i;
    this.makeShip();
    this.buildTeam();
    this.hearts = Math.min(this.hearts, this.maxHearts());
    const k = this.kind();
    this.burst(this.pos, k.laser, 40, 20, 3);
    this.beep(300, 1200, 0.3, "sine", 0.08);
    this.toast(`${k.emoji} You're flying the <b>${k.name}</b>!<br><small>${k.what}</small>`);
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
      const [x, y, z, yaw, pitch] = this.save.pos;
      this.pos.set(x, y, z);
      this.yaw = yaw;
      this.pitch = pitch;
    }
    this.hearts = this.maxHearts();
    this.energy = this.maxEnergy();
  }

  private writeSave() {
    this.save.pos = [+this.pos.x.toFixed(1), +this.pos.y.toFixed(1), +this.pos.z.toFixed(1), +this.yaw.toFixed(2), +this.pitch.toFixed(2)];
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
    return 12 + this.lv("armor") * 2 + this.kind().hearts;
  }
  private maxEnergy() {
    return [100, 150, 200][this.lv("battery")];
  }
  private magnet() {
    return [12, 25, 40][this.lv("magnet")];
  }

  // --- Main loop -----------------------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    if (this.playing && !this.paused) {
      this.now += dt;
      this.update(dt);
    } else this.idle(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private idle(dt: number) {
    this.now += dt * 0.3;
    this.animateShip(dt, 0);
    if (!this.playing) {
      const a = performance.now() / 7000;
      this.camera.position.set(this.pos.x + Math.sin(a) * 16, this.pos.y + 4, this.pos.z + Math.cos(a) * 16);
      this.camera.lookAt(this.pos);
    }
    this.moveSky();
  }

  private update(dt: number) {
    this.fly(dt);
    this.updateGuns(dt);
    this.updateSaucers(dt);
    this.updateFighters(dt);
    this.updateRocks(dt);
    this.updateBoss(dt);
    this.updateTeam(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    this.updateMissions(dt);
    this.updateSparks(dt);
    this.placeCamera(dt);
    this.updateHud();
  }

  // --- Flying ------------------------------------------------------------------------------------

  private forward(v = new THREE.Vector3()) {
    return v.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  private fly(dt: number) {
    const k = this.keys;
    const turn = (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) - (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0);
    const climb = (k.has("ArrowUp") ? 1 : 0) - (k.has("ArrowDown") ? 1 : 0);
    this.yaw += turn * 1.6 * dt;
    this.turnSmooth += (turn - this.turnSmooth) * Math.min(1, dt * 5);
    this.mouseIdle += dt;
    if (climb) this.pitch += climb * 1.2 * dt;
    else if (this.mouseIdle > 1.2) this.pitch *= Math.max(0, 1 - dt * 0.6);
    this.pitch = clamp(this.pitch, -1.4, 1.4);

    this.boosting = (k.has("ShiftLeft") || k.has("ShiftRight")) && this.energy > 0;
    this.energy = clamp(this.energy + (this.boosting ? -30 : 15) * dt, 0, this.maxEnergy());
    const max = 70 * this.kind().speed * (1 + 0.12 * this.lv("engine"));
    const target = this.boosting ? max * 1.9 : k.has("KeyW") ? max : k.has("KeyS") ? max * 0.12 : max * 0.6;
    this.speed += (target - this.speed) * Math.min(1, dt * 1.6);
    this.pos.addScaledVector(this.forward(), this.speed * dt);

    // Planets are solid: you bump off them (it doesn't hurt).
    for (const pl of this.planets) {
      const d = this.pos.distanceTo(pl.pos), min = pl.def.r * 1.02 + 9;
      if (d < min) this.pos.sub(pl.pos).setLength(min).add(pl.pos);
    }
    // Bump off asteroids and the station's middle.
    for (let i = 0; i < this.belt.length; i++) {
      const b = this.belt[i], min = this.beltSize[i] + 5;
      if (Math.abs(b.x - this.pos.x) > min || Math.abs(b.z - this.pos.z) > min || Math.abs(b.y - this.pos.y) > min) continue;
      if (b.distanceTo(this.pos) < min) this.pos.sub(b).setLength(min).add(b);
    }
    if (Math.hypot(this.pos.x, this.pos.z) < 10 && Math.abs(this.pos.y) < 16) this.pos.setX(this.pos.x * 1.1 + 0.5);
    // The edge of space: you get turned back.
    if (this.pos.length() > 2800) {
      const back = Math.atan2(-this.pos.x, -this.pos.z);
      this.yaw += angleDiff(back, this.yaw) * Math.min(1, dt * 1.5);
      if (Math.floor(this.now * 2) % 6 === 0) this.toast("🌌 That's the edge of the galaxy! Turning back...");
    }
    // Heal at the space station.
    if (this.pos.length() < 80) {
      this.healT += dt;
      if (this.healT > 0.35 && this.hearts < this.maxHearts()) {
        this.healT = 0;
        this.hearts++;
        this.burst(this.pos, 0x6affb0, 8, 6, 1.5);
        this.beep(660, 990, 0.12);
      }
    }
    if (this.hurtT > 0) this.hurtT -= dt;
    this.animateShip(dt, this.turnSmooth);
  }

  private animateShip(dt: number, turn: number) {
    const r = this.rig;
    this.roll += (-turn * 0.7 - this.roll) * Math.min(1, dt * 5);
    r.root.position.copy(this.pos);
    r.root.rotation.set(-this.pitch, this.yaw, this.roll);
    this.rollCd -= dt;
    if (this.rollT > 0) {
      this.rollT = Math.max(0, this.rollT - dt);
      r.root.rotation.z = this.roll + this.rollDir * (1 - this.rollT / 0.6) * Math.PI * 2;
    }
    const thrust = this.boosting ? 1.8 : this.speed / 70;
    for (const f of r.flames) f.scale.set(1, 0.5 + thrust + Math.sin(this.now * 40) * 0.1, 1);
    r.body.position.y = Math.sin(this.now * 2) * 0.08;
    r.shield.visible = this.rollT > 0;
    r.root.visible = (this.hurtT <= 0 || Math.floor(this.hurtT * 12) % 2 === 0) && r.root.position.distanceTo(this.camera.position) > 3;
  }

  /** A barrel roll! While rolling, nothing can hurt you. */
  private barrelRoll(dir: number) {
    if (this.rollCd > 0) return;
    this.rollT = 0.6;
    this.rollCd = 0.9;
    this.rollDir = dir;
    this.beep(400, 1200, 0.25, "sine", 0.06);
  }

  private placeCamera(dt: number) {
    if (!this.freeLook) {
      this.lookYaw *= Math.max(0, 1 - dt * 3);
      this.lookPitch *= Math.max(0, 1 - dt * 3);
    }
    const cp = this.pitch * 0.7 - this.lookPitch, cy = this.yaw + this.lookYaw;
    const dir = new THREE.Vector3(Math.sin(cy) * Math.cos(cp), Math.sin(cp), Math.cos(cy) * Math.cos(cp));
    const want = this.pos.clone().addScaledVector(dir, -this.camDist).add(new THREE.Vector3(0, this.camDist * 0.25, 0));
    this.camera.position.lerp(want, 1 - Math.exp(-dt * (this.freeLook ? 14 : 7)));
    const looking = Math.min(1, (Math.abs(this.lookYaw) + Math.abs(this.lookPitch)) * 3);
    this.camera.lookAt(this.pos.clone().addScaledVector(this.forward(), 10 * (1 - looking)));
    const fov = this.boosting ? 80 : 65;
    this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 4);
    this.camera.updateProjectionMatrix();
    this.moveSky();
  }

  private moveSky() {
    this.scene.getObjectByName("sky")!.position.copy(this.camera.position);
    this.scene.getObjectByName("stars")!.position.copy(this.camera.position);
  }

  private hurt(msg: string) {
    if (this.hurtT > 0) return;
    if (this.rollT > 0) {
      this.toast("🌀 Dodged it with a barrel roll!");
      return;
    }
    this.hearts--;
    this.hurtT = 1.2;
    this.beep(220, 90, 0.3);
    this.flashScreen();
    if (this.hearts <= 0) this.faint();
    else this.toast(msg);
  }

  private faint() {
    const lost = Math.min(15, this.save.crystals);
    this.save.crystals -= lost;
    this.toast(`💥 Your ship got wrecked${lost ? ` and dropped ${lost} crystals` : ""}! Back to the station...`);
    this.burst(this.pos, 0xffa040, 60, 30, 4);
    this.pos.set(0, 0, -60);
    this.yaw = Math.PI;
    this.pitch = 0;
    this.speed = 0;
    this.hearts = this.maxHearts();
    this.energy = this.maxEnergy();
    this.hurtT = 2.5;
    if (this.race) this.endRace(false);
    this.team.forEach((w, i) => w.rig.root.position.copy(this.slotPos(i)));
    for (const f of this.fighters) this.scene.remove(f.g);
    this.fighters = [];
    for (const p of this.plasma) p.life = 0;
  }

  // --- Lasers ------------------------------------------------------------------------------------

  /** Everything your lasers can hit. */
  private targets(): Target[] {
    const list: Target[] = [];
    for (const s of this.saucers) list.push({ o: s.g, name: s.mission ? "🛸 Blaze saucer" : "🛸 Saucer", p: s.g.position, r: 9, hit: (d, at) => this.hitSaucer(s, d, at) });
    for (const f of this.fighters) list.push({ o: f.g, name: "👾 Alien fighter", p: f.g.position, r: 6, hit: (d, at) => this.hitFighter(f, d, at) });
    for (const rk of this.rocks) list.push({ o: rk.m, name: "🌙 Moon rock", p: rk.m.position, r: 7, hit: (d, at) => this.hitRock(rk, d, at) });
    if (this.boss) {
      const b = this.boss;
      b.rig.cores.forEach((c, i) => {
        if (b.hp[i] > 0) list.push({ o: c, name: b.kind === "mother" ? "👾 Mothership core" : "⚔️ Warship core", p: c.getWorldPosition(new THREE.Vector3()), r: b.kind === "mother" ? 10 : 5.5, hit: (d, at) => this.hitCore(i, d, at) });
      });
    }
    return list;
  }

  private updateGuns(dt: number) {
    this.fireCd -= dt;
    const firing = this.keys.has("Space") || this.keys.has("KeyF") || this.mouseFire;
    if (!firing || this.fireCd > 0) return;
    const k = this.kind();
    this.fireCd = k.rate * [1, 0.8, 0.62][this.lv("rapid")];
    const fwd = this.forward();
    // Locked on? Every laser goes for that target.
    const locked = this.lockTarget();
    let best = 0.975, aim: THREE.Vector3 | undefined = locked?.p.clone();
    if (!aim) for (const t of this.targets()) {
      const to = t.p.clone().sub(this.pos), d = to.length();
      if (d > 500) continue;
      const dot = to.divideScalar(d).dot(fwd);
      if (dot > best) {
        best = dot;
        aim = t.p.clone();
      }
    }
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const dmg = k.dmg + this.lv("power");
    for (let n = 0; n < k.shots; n++) {
      this.gunSide = -this.gunSide;
      const side = k.shots > 1 ? n - 1 : k.key === "zoomer" || k.key === "tank" ? 0 : this.gunSide;
      const from = this.pos.clone().addScaledVector(right, side * 2 * SHIP_SIZE).addScaledVector(fwd, 3 * SHIP_SIZE);
      let dir = aim ? aim.clone().sub(from).normalize() : fwd.clone();
      if (k.shots > 1) dir = dir.addScaledVector(right, (n - 1) * 0.06).normalize();
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, color: k.laser, blending: THREE.AdditiveBlending, depthWrite: false }));
      o.scale.set(k.laserSize, k.laserSize, 1);
      o.position.copy(from);
      const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.18 * k.laserSize, 2.4, 4, 8), glow(0xffffff));
      core.rotation.x = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(o, core);
      holder.position.copy(from);
      o.position.set(0, 0, 0);
      holder.lookAt(from.clone().add(dir));
      this.scene.add(holder);
      this.lasers.push({ o: holder, vel: dir.multiplyScalar(this.speed + 320), life: 1.6, dmg, lock: locked?.o });
    }
    this.beep(k.key === "tank" ? 220 : 1400, k.key === "tank" ? 80 : 500, 0.1, "square", 0.025);
  }

  private updateShots(dt: number) {
    const targets = this.targets();
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const s = this.lasers[i], from = s.o.position.clone();
      s.life -= dt;
      const lt = s.lock && targets.find((t) => t.o === s.lock);
      if (lt) {
        // Locked lasers curve toward their target.
        const sp = s.vel.length();
        s.vel.lerp(lt.p.clone().sub(s.o.position).setLength(sp), Math.min(1, dt * 8)).setLength(sp);
        s.o.lookAt(s.o.position.clone().add(s.vel));
      }
      s.o.position.addScaledVector(s.vel, dt);
      let hit = s.life <= 0;
      if (!hit) for (const t of targets) {
        if (segDist(from, s.o.position, t.p) < t.r) {
          hit = true;
          t.hit(s.dmg, s.o.position.clone());
          break;
        }
      }
      if (!hit) for (const pl of this.planets) if (s.o.position.distanceTo(pl.pos) < pl.def.r) hit = true;
      if (hit) {
        this.scene.remove(s.o);
        this.lasers.splice(i, 1);
      }
    }
    for (let i = this.plasma.length - 1; i >= 0; i--) {
      const s = this.plasma[i], from = s.o.position.clone();
      s.life -= dt;
      s.o.position.addScaledVector(s.vel, dt);
      let hit = s.life <= 0;
      if (!hit && segDist(from, s.o.position, this.pos) < 3 * SHIP_SIZE) {
        hit = true;
        this.burst(s.o.position, 0xd040ff, 16, 10, 2);
        this.hurt("💜 Ouch! Alien plasma!");
      }
      if (hit) {
        this.scene.remove(s.o);
        this.plasma.splice(i, 1);
      }
    }
  }

  /** Aliens aim where you're going to be! */
  private alienShoot(from: THREE.Vector3, speed: number, spread: number) {
    const vel = this.forward().multiplyScalar(this.speed);
    const t = from.distanceTo(this.pos) / speed;
    const aim = this.pos.clone().addScaledVector(vel, t * 0.8).sub(from).normalize();
    aim.x += (Math.random() - 0.5) * spread;
    aim.y += (Math.random() - 0.5) * spread;
    aim.z += (Math.random() - 0.5) * spread;
    const o = new THREE.Mesh(this.plasmaGeo, this.plasmaMat);
    o.position.copy(from);
    this.scene.add(o);
    this.plasma.push({ o, vel: aim.normalize().multiplyScalar(speed), life: 5, dmg: 1 });
    if (from.distanceTo(this.pos) < 200) this.beep(300, 120, 0.12, "sawtooth", 0.025);
  }

  /** The thing you're locked onto, if it's still there. */
  private lockTarget(): Target | undefined {
    if (!this.lock) return undefined;
    const t = this.targets().find((x) => x.o === this.lock);
    if (!t || t.p.distanceTo(this.pos) > 1000) {
      this.lock = undefined;
      return undefined;
    }
    return t;
  }

  /** Lock onto the best target in front of you. Press again to pick the next one, and again to stop. */
  private toggleLock() {
    const fwd = this.forward();
    const list = this.targets()
      .map((t) => {
        const to = t.p.clone().sub(this.pos), d = to.length();
        return { t, d, score: to.divideScalar(d).dot(fwd) - d / 1500 };
      })
      .filter((x) => x.d < 800 && x.score > -0.2)
      .sort((a, b) => b.score - a.score);
    if (!list.length) {
      this.lock = undefined;
      this.toast("🎯 Nothing to lock onto nearby.");
      return;
    }
    const at = list.findIndex((x) => x.t.o === this.lock);
    const next = at < 0 ? list[0] : list[at + 1];
    if (!next) {
      this.lock = undefined;
      this.toast("🎯 Lock off");
      this.beep(600, 300, 0.12);
      return;
    }
    this.lock = next.t.o;
    this.beep(900, 1400, 0.1, "square", 0.04);
    this.toast(`🎯 Locked on: <b>${next.t.name}</b>! Your lasers will go for it.`, 2000);
  }

  private drawLock() {
    const t = this.lockTarget(), el = this.ui.lock;
    if (!t) {
      el.style.display = "none";
      return;
    }
    const v = t.p.clone().project(this.camera);
    let x = v.x, y = v.y;
    const behind = v.z > 1;
    if (behind) {
      x = -x;
      y = -y;
    }
    const edge = behind || Math.abs(x) > 0.95 || Math.abs(y) > 0.92;
    if (edge) {
      const s2 = Math.max(Math.abs(x) / 0.95, Math.abs(y) / 0.92, 0.0001);
      x /= s2;
      y /= s2;
    }
    const d = Math.round(t.p.distanceTo(this.pos));
    const size = clamp(2400 / Math.max(d, 1), 40, 120);
    el.style.display = "block";
    el.style.left = `${(x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-y * 0.5 + 0.5) * window.innerHeight}px`;
    const spin = (this.now * 90) % 360;
    el.innerHTML = edge
      ? `<div style="font-size:34px;transform:rotate(${Math.atan2(-y, x)}rad)">➤</div>🎯 ${t.name}`
      : `<div style="width:${size}px;height:${size}px;margin:auto;border:4px dashed #ff4a5a;border-radius:12px;transform:rotate(${spin}deg);box-shadow:0 0 10px #ff4a5a"></div>🎯 ${t.name}<br>${d} m`;
    el.style.transform = edge ? "translate(-50%,-50%)" : `translate(-50%, -${size / 2 + 4}px)`;
  }

  // --- Your team --------------------------------------------------------------------------------

  /** The other 3 ships fly with you. */
  private buildTeam() {
    const old = new Map(this.team.map((w) => [w.ki, w]));
    for (const w of this.team) {
      this.scene.remove(w.rig.root);
      w.label.remove();
    }
    this.team = [];
    SHIP_KINDS.forEach((k, ki) => {
      if (ki === this.save.kind) return;
      const slot = this.team.length;
      const rig = buildShip(SHIP_PAINTS[[1, 2, 3, 4][slot] ?? 0], k);
      rig.root.scale.setScalar(SHIP_SIZE);
      const prev = old.get(ki);
      rig.root.position.copy(prev ? prev.rig.root.position : this.slotPos(slot));
      rig.root.rotation.y = this.yaw;
      rig.shield.visible = false;
      this.scene.add(rig.root);
      const label = this.el("div", { position: "fixed", left: "0", top: "0", transform: "translate(-50%,-100%)", textAlign: "center", fontSize: "13px", fontWeight: "900", display: "none", pointerEvents: "none", textShadow: "0 0 3px #000, 0 0 6px #000" });
      this.team.push({ ki, rig, vel: prev?.vel ?? new THREE.Vector3(), cd: 1 + slot * 0.3, mode: this.save.team, slot, rollT: 0, label, sayT: 0, said: "" });
    });
  }

  private slotPos(slot: number) {
    const [x, y, z] = SLOTS[slot] ?? SLOTS[0], L = 13 * SHIP_SIZE;
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    return this.pos.clone().addScaledVector(right, x * L).add(new THREE.Vector3(0, y * L, 0)).addScaledVector(this.forward(), z * L);
  }

  private updateTeam(dt: number) {
    if (!this.team.length) return;
    const tg = this.targets();
    const taken = new Set<THREE.Object3D>();
    const look = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
    for (const w of this.team) {
      const k = SHIP_KINDS[w.ki], p = w.rig.root.position;
      let tgt = w.target ? tg.find((t) => t.o === w.target) : undefined;
      const nearest = (from: THREE.Vector3, max: number) => {
        let best: (typeof tg)[number] | undefined, bd = max;
        for (const t of tg) {
          const d = t.p.distanceTo(from) + (taken.has(t.o) ? 150 : 0);
          if (d < bd) {
            bd = d;
            best = t;
          }
        }
        return best;
      };
      const want = new THREE.Vector3();
      const fast = 110 * k.speed;
      if (w.mode === "together") {
        // Stay next to you and shoot whatever is close to you.
        if (!tgt || tgt.p.distanceTo(this.pos) > 320) tgt = nearest(this.pos, 260);
        const spot = this.slotPos(w.slot);
        const far = spot.distanceTo(p);
        want.copy(this.forward()).multiplyScalar(this.speed).addScaledVector(spot.sub(p), 2);
        want.clampLength(0, far > 300 ? 600 : this.speed + 120);
      } else {
        // Split up: each one hunts its own alien.
        if (!tgt) tgt = nearest(p, 2500);
        if (tgt) {
          const a = this.now * 0.7 + w.slot * 2.1, R = tgt.r * 5 + 30;
          const orbit = tgt.p.clone().add(new THREE.Vector3(Math.cos(a) * R, 15 + Math.sin(a * 1.3) * 10, Math.sin(a) * R));
          want.copy(orbit).sub(p).multiplyScalar(1.4).clampLength(0, fast * (orbit.distanceTo(p) > 500 ? 2.5 : 1.3));
        } else {
          const spot = this.slotPos(w.slot);
          want.copy(this.forward()).multiplyScalar(this.speed).addScaledVector(spot.sub(p), 1.5).clampLength(0, fast * 2);
        }
      }
      w.target = tgt?.o;
      if (tgt) taken.add(tgt.o);
      w.vel.lerp(want, Math.min(1, dt * 2.5));
      p.addScaledVector(w.vel, dt);
      for (const pl of this.planets) {
        const d = p.distanceTo(pl.pos), min = pl.def.r * 1.02 + 9;
        if (d < min) p.sub(pl.pos).setLength(min).add(pl.pos);
      }
      // Don't crash into you.
      const me = p.distanceTo(this.pos);
      if (me < 9 * SHIP_SIZE) p.sub(this.pos).setLength(9 * SHIP_SIZE).add(this.pos);
      // Point the way they fly (or at their target when shooting).
      const face = tgt && tgt.p.distanceTo(p) < 200 ? tgt.p : p.clone().add(w.vel.lengthSq() > 4 ? w.vel : this.forward());
      q.setFromRotationMatrix(look.lookAt(face, p, UP));
      w.rig.root.quaternion.slerp(q, Math.min(1, dt * 4));
      if (w.rollT > 0) w.rollT = Math.max(0, w.rollT - dt);
      w.rig.body.rotation.z = w.rollT > 0 ? (1 - w.rollT / 0.8) * Math.PI * 2 : 0;
      for (const f of w.rig.flames) f.scale.set(1, 0.6 + Math.min(1.5, w.vel.length() / 70) + Math.sin(this.now * 40 + w.slot) * 0.1, 1);
      w.rig.root.visible = w.rig.root.position.distanceTo(this.camera.position) > 7;
      // Shoot!
      w.cd -= dt;
      if (tgt && w.cd <= 0 && tgt.p.distanceTo(p) < 380) {
        w.cd = Math.max(0.45, k.rate * 3);
        this.wingFire(w, tgt);
      }
      // Name tag and speech bubble.
      if (w.sayT > 0) w.sayT -= dt;
      const v = p.clone().add(new THREE.Vector3(0, 5 * SHIP_SIZE, 0)).project(this.camera);
      if (v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && me < 700) {
        w.label.style.display = "block";
        w.label.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
        w.label.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
        w.label.innerHTML = (w.sayT > 0 ? `<div style="background:#fff;color:#222;text-shadow:none;padding:5px 10px;border-radius:12px;margin-bottom:3px;font-size:15px;max-width:240px">${w.said}</div>` : "") + `${k.emoji} ${k.name}`;
      } else w.label.style.display = "none";
    }
    if (this.chatLogT > 0) {
      this.chatLogT -= dt;
      if (this.chatLogT <= 0) this.ui.chatlog.style.opacity = "0";
    }
  }

  private wingFire(w: Wing, tgt: Target) {
    const k = SHIP_KINDS[w.ki], from = w.rig.root.position.clone();
    for (let n = 0; n < k.shots; n++) {
      const dir = tgt.p.clone().sub(from).normalize();
      if (k.shots > 1) dir.x += (n - 1) * 0.05;
      const holder = new THREE.Group();
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, color: k.laser, blending: THREE.AdditiveBlending, depthWrite: false }));
      o.scale.set(k.laserSize, k.laserSize, 1);
      const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.18 * k.laserSize, 2.4, 4, 8), glow(0xffffff));
      core.rotation.x = Math.PI / 2;
      holder.add(o, core);
      holder.position.copy(from).addScaledVector(dir, 4 * SHIP_SIZE);
      holder.lookAt(holder.position.clone().add(dir));
      this.scene.add(holder);
      this.lasers.push({ o: holder, vel: dir.normalize().multiplyScalar(w.vel.length() + 300), life: 1.8, dmg: k.dmg, lock: tgt.o });
    }
    if (from.distanceTo(this.pos) < 150) this.beep(1200, 500, 0.08, "square", 0.012);
  }

  private say(w: Wing, text: string) {
    const k = SHIP_KINDS[w.ki];
    w.said = text;
    w.sayT = 3.5;
    this.log(`${k.emoji} <b>${k.name}:</b> ${text}`);
  }

  private log(line: string) {
    this.chatLog.push(line);
    if (this.chatLog.length > 6) this.chatLog.shift();
    this.ui.chatlog.innerHTML = this.chatLog.join("<br>");
    this.ui.chatlog.style.opacity = "1";
    this.chatLogT = 8;
  }

  private openChat() {
    this.chatOpen = true;
    this.keys.clear();
    this.mouseFire = false;
    this.ui.chat.style.display = "flex";
    if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => this.ui.chatInput.focus(), 0);
  }

  private closeChat(relock = true) {
    this.chatOpen = false;
    this.keys.clear();
    this.ui.chat.style.display = "none";
    (this.ui.chatInput as HTMLInputElement).blur();
    if (relock && this.playing && !this.paused) this.renderer.domElement.requestPointerLock?.();
  }

  /** Read what you typed and tell your team what to do. */
  private talk(text: string) {
    const t = text.toLowerCase();
    this.log(`🧑‍🚀 <b>You:</b> ${text.replace(/</g, "&lt;")}`);
    const has = (...words: string[]) => words.some((wd) => new RegExp(`\\b${wd.replace("*", "\\w*")}\\b`).test(t));
    // Talking to just one ship? ("zoomer split up")
    const named = this.team.filter((w) => t.includes(SHIP_KINDS[w.ki].name.toLowerCase().split("-")[0]) || t.includes(SHIP_KINDS[w.ki].key));
    const who = named.length ? named : this.team;
    const pick = (...lines: string[]) => lines[Math.floor(Math.random() * lines.length)];
    let mode: TeamMode | undefined;
    if (has("split*", "spread", "scatter", "hunt*", "attack*", "go get", "separate", "fight*", "destroy", "kill")) mode = "split";
    else if (has("together", "regroup*", "gather", "regather", "come", "follow*", "back", "formation", "here", "group", "with me")) mode = "together";
    if (mode) {
      who.forEach((w, i) => {
        w.mode = mode!;
        w.target = undefined;
        setTimeout(() => this.say(w, mode === "split"
          ? pick("On it! Going alien hunting! 🔫", "Splitting up! I'll get that one!", "Roger! Spreading out! 🚀", "Leave the aliens to me!")
          : pick("Coming back to you! 🤝", "On my way, leader!", "Regrouping! 🚀", "Right behind you!")), 250 + i * 450);
      });
      if (!named.length) this.save.team = mode;
      this.beep(700, 1000, 0.12, "sine", 0.06);
      return;
    }
    if (has("trick*", "roll*", "flip*", "spin*", "show off", "cool")) {
      who.forEach((w, i) => setTimeout(() => {
        w.rollT = 0.8;
        this.say(w, pick("Wheee! 🌀", "Check this out!", "Barrel roll!", "Ta-da! ✨"));
      }, i * 350));
      return;
    }
    if (has("hi", "hello", "hey", "yo", "sup")) {
      who.forEach((w, i) => setTimeout(() => this.say(w, pick("Hi, leader! 👋", "Hey there, Ranger!", "Hello! Ready to fly!", "Yo! 🚀")), i * 400));
      return;
    }
    if (has("good", "great", "nice", "thanks", "thank", "awesome")) {
      who.forEach((w, i) => setTimeout(() => this.say(w, pick("Thanks! 😄", "You're awesome too!", "Team Star Rangers! ⭐")), i * 400));
      return;
    }
    this.say(who[Math.floor(Math.random() * who.length)], 'Huh? Try "split up", "get together" or "do a trick"!');
  }

  // --- Aliens ------------------------------------------------------------------------------------

  private updateSaucers(dt: number) {
    for (const s of this.saucers) {
      s.a += dt * (s.mission ? 0.18 : 0.12);
      s.g.position.set(s.center.x + Math.cos(s.a) * s.orbit, s.center.y + Math.sin(s.a + s.tilt * 3) * s.orbit * s.tilt, s.center.z + Math.sin(s.a) * s.orbit);
      s.g.rotation.y += dt * 2;
      if (s.flash > 0) {
        s.flash -= dt;
        s.g.scale.setScalar(SAUCER_SIZE * (1 + Math.max(0, s.flash)));
      }
      const d = s.g.position.distanceTo(this.pos);
      if (d < 11) this.hurt("🛸 Bonk! You hit a saucer!");
      if (d > 280) continue;
      s.cd -= dt;
      if (s.cd <= 0) {
        s.cd = 1.6 + Math.random() * 1.2;
        this.alienShoot(s.g.position.clone(), 110, 0.05);
      }
    }
  }

  private hitSaucer(s: Saucer, dmg: number, at: THREE.Vector3) {
    s.hp -= dmg;
    s.flash = 0.2;
    this.burst(at, 0xffe040, 10, 10, 2);
    this.beep(600, 300, 0.08);
    if (s.hp > 0) return;
    this.saucers.splice(this.saucers.indexOf(s), 1);
    this.scene.remove(s.g);
    this.explode(s.g.position, 0x9a8ac8);
    for (let k = 0; k < 4; k++) this.dropLoose(s.g.position, false);
    if (Math.random() < 0.25) this.dropLoose(s.g.position, true);
    if (s.mission) {
      this.save.saucers.push(s.id);
      const n = this.save.saucers.length;
      if (n >= 6) this.addShard("saucers");
      else this.toast(`🛸 Saucer down! ${n}/6 near Blaze`);
    } else {
      // Normal saucers come back after a while.
      const { center, orbit } = s;
      setTimeout(() => this.addSaucer(s.id, center, orbit, false), 60000);
    }
  }

  private updateFighters(dt: number) {
    const far = this.pos.length() > 250;
    const max = Math.min(4, 1 + Math.floor(this.save.shards.length / 2));
    this.fighterT -= dt;
    if (far && this.fighterT <= 0 && this.fighters.length < max) {
      this.fighterT = Math.max(9, 18 - this.save.shards.length * 1.5);
      this.spawnFighter();
    }
    for (let i = this.fighters.length - 1; i >= 0; i--) {
      const f = this.fighters[i], p = f.g.position;
      // Fly around you at a short distance and shoot.
      const a = this.now * 0.8 + f.side * 2;
      const spot = this.pos.clone().addScaledVector(this.forward(), 30).add(new THREE.Vector3(Math.cos(a) * 25, Math.sin(a * 1.3) * 12, Math.sin(a) * 25));
      const want = this.forward().multiplyScalar(this.speed).add(spot.sub(p).multiplyScalar(1.6));
      if (want.length() > this.speed + 60) want.setLength(this.speed + 60);
      f.vel.lerp(want, Math.min(1, dt * 2.5));
      p.addScaledVector(f.vel, dt);
      f.g.lookAt(this.pos);
      f.cd -= dt;
      const d = p.distanceTo(this.pos);
      if (f.cd <= 0 && d < 200) {
        f.cd = 1.4 + Math.random();
        this.alienShoot(p.clone(), 130, 0.06);
      }
      if (d < 7) {
        this.hurt("👾 An alien fighter crashed into you!");
        this.hitFighter(f, 99, p.clone());
      } else if (d > 900) {
        this.scene.remove(f.g);
        this.fighters.splice(i, 1);
      }
    }
  }

  private spawnFighter() {
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const p = this.pos.clone().addScaledVector(this.forward(), -150).addScaledVector(side, (Math.random() - 0.5) * 200).add(new THREE.Vector3(0, 30, 0));
    const g = bake(buildFighter());
    g.scale.setScalar(FIGHTER_SIZE);
    g.position.copy(p);
    this.scene.add(g);
    this.fighters.push({ g, vel: new THREE.Vector3(), hp: 2, cd: 3, side: Math.random() * 6 });
    if (this.fighters.length === 1) this.toast("👾 Alien fighters are chasing you! Blast them!");
  }

  private hitFighter(f: Fighter, dmg: number, at: THREE.Vector3) {
    f.hp -= dmg;
    this.burst(at, 0xff6040, 8, 8, 1.6);
    if (f.hp > 0) return;
    const i = this.fighters.indexOf(f);
    if (i >= 0) this.fighters.splice(i, 1);
    this.scene.remove(f.g);
    this.explode(f.g.position, 0xc8403a);
    for (let k = 0; k < 2; k++) this.dropLoose(f.g.position, false);
  }

  private updateRocks(dt: number) {
    for (const rk of this.rocks) {
      rk.a += dt * 0.12;
      rk.m.position.set(rk.center.x + Math.cos(rk.a) * rk.orbit, rk.center.y + Math.sin(rk.a * 2) * 25, rk.center.z + Math.sin(rk.a) * rk.orbit);
      rk.m.rotation.x += dt * 0.5;
      rk.m.rotation.y += dt * 0.7;
    }
  }

  private hitRock(rk: Rock, dmg: number, at: THREE.Vector3) {
    rk.hp -= dmg;
    this.burst(at, 0xb06aff, 12, 10, 2);
    this.beep(300, 200, 0.08);
    if (rk.hp > 0) return;
    this.rocks.splice(this.rocks.indexOf(rk), 1);
    this.scene.remove(rk.m);
    this.explode(rk.m.position, 0xb06aff);
    for (let k = 0; k < 3; k++) this.dropLoose(rk.m.position, false);
    this.save.rocks.push(rk.id);
    const n = this.save.rocks.length;
    if (n >= 8) this.addShard("rocks");
    else this.toast(`🌙 Moon rock smashed! ${n}/8`);
  }

  // --- Bosses ------------------------------------------------------------------------------------

  private spawnBoss(kind: "warship" | "mother") {
    const rig = kind === "warship" ? buildWarship() : buildMothership();
    rig.root.scale.setScalar(kind === "warship" ? 1.7 : 1.5);
    this.scene.add(rig.root);
    const n = rig.cores.length, hp = kind === "warship" ? 15 : 40;
    const saved = kind === "warship" ? this.save.cores : [];
    this.boss = { rig, hp: Array.from({ length: n }, (_, i) => (saved.includes(i) ? 0 : hp)), a: 0, cd: 3, spawnT: 10, kind };
    rig.cores.forEach((c, i) => (c.visible = this.boss!.hp[i] > 0));
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    const pl = this.planets[b.kind === "warship" ? 4 : 5];
    const root = b.rig.root;
    b.a += dt * (b.kind === "warship" ? 0.05 : 0.03);
    const R = pl.def.r + (b.kind === "warship" ? 160 : 210);
    root.position.set(pl.pos.x + Math.cos(b.a) * R, pl.pos.y + (b.kind === "mother" ? 60 : 20), pl.pos.z + Math.sin(b.a) * R);
    if (b.kind === "warship") root.rotation.y = Math.atan2(-Math.sin(b.a), Math.cos(b.a));
    b.rig.spin.rotation.y += dt * 0.3;
    for (const c of b.rig.cores) c.scale.setScalar(1 + Math.sin(this.now * 5) * 0.12);
    // Don't fly through it.
    const minD = b.kind === "mother" ? 82 : 42;
    if (this.pos.distanceTo(root.position) < minD) {
      this.pos.sub(root.position).setLength(minD).add(root.position);
      this.hurt("💥 You crashed into the alien ship!");
    }
    if (this.pos.distanceTo(root.position) > 450) return;
    b.cd -= dt;
    if (b.cd <= 0) {
      b.cd = b.kind === "mother" ? 1.3 : 1.8;
      b.rig.cores.forEach((c, i) => b.hp[i] > 0 && this.alienShoot(c.getWorldPosition(new THREE.Vector3()), 120, 0.1));
    }
    if (b.kind === "mother") {
      b.spawnT -= dt;
      if (b.spawnT <= 0 && this.fighters.length < 5) {
        b.spawnT = 10;
        this.spawnFighter();
      }
    }
  }

  private hitCore(i: number, dmg: number, at: THREE.Vector3) {
    const b = this.boss!;
    b.hp[i] -= dmg;
    this.burst(at, 0xff4060, 14, 12, 2.5);
    this.beep(250, 150, 0.08, "square", 0.04);
    if (b.hp[i] > 0) return;
    b.rig.cores[i].visible = false;
    this.explode(b.rig.cores[i].getWorldPosition(new THREE.Vector3()), 0xff4060);
    if (b.kind === "warship") this.save.cores.push(i);
    const left = b.hp.filter((h) => h > 0).length;
    if (left > 0) {
      this.toast(`💥 Core destroyed! ${left} left!`);
      return;
    }
    const p = b.rig.root.position.clone();
    this.scene.remove(b.rig.root);
    this.boss = undefined;
    for (let k = 0; k < 8; k++) this.explode(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 60)), k % 2 ? 0xffa040 : 0xd040ff);
    for (let k = 0; k < 30; k++) this.dropLoose(p, false);
    this.addShard(b.kind);
  }

  // --- Missions -----------------------------------------------------------------------------------

  private addShard(id: MissionId) {
    if (this.save.shards.includes(id)) return;
    this.save.shards.push(id);
    const n = this.save.shards.length;
    const pl = PLANETS.find((p) => p.mission === id)!;
    this.burst(this.pos, 0xffe070, 60, 25, 3);
    this.fanfare();
    this.toast(`⭐ You won the <b>${pl.name} Star Shard</b>! (${n}/6)`, 5000);
    if (n >= 5 && id !== "mother" && !this.save.shards.includes("mother") && !this.boss) {
      this.spawnBoss("mother");
      setTimeout(() => this.toast("👾 The ALIEN MOTHERSHIP has appeared at Darkstar! Go save the galaxy!", 6000), 5200);
    } else if (id === "warship" && n >= 5 && !this.save.shards.includes("mother")) setTimeout(() => this.spawnBoss("mother"), 100);
    if (id === "mother") {
      this.save.won = true;
      setTimeout(() => this.showWin(), 1800);
    }
    this.writeSave();
  }

  private updateMissions(dt: number) {
    // Lost astronauts.
    for (let i = this.astronauts.length - 1; i >= 0; i--) {
      const a = this.astronauts[i];
      a.g.rotation.y += dt;
      a.g.position.y += Math.sin(this.now * 1.5 + i) * dt * 0.8;
      if (a.g.position.distanceTo(this.pos) < 12) {
        this.scene.remove(a.g);
        this.astronauts.splice(i, 1);
        this.save.rescued.push(a.id);
        this.burst(a.g.position, 0xffffff, 30, 12, 2);
        this.beep(800, 1600, 0.3, "sine", 0.08);
        const n = this.save.rescued.length;
        if (n >= 4) this.addShard("rescue");
        else this.toast(`🧑‍🚀 "Thank you, Ranger!" You rescued an astronaut! ${n}/4`);
      }
    }
    // Ring race around Frostia.
    if (this.save.shards.includes("rings")) return;
    if (!this.race) {
      if (this.rings[0].position.distanceTo(this.pos) < 10) {
        this.race = { next: 1, t: 50 };
        this.toast("❄️ Ring race! Fly through all 10 rings in 50 seconds!");
        this.chime(0);
        this.showRings();
      }
      return;
    }
    this.race.t -= dt;
    const r = this.rings[this.race.next];
    r.scale.setScalar(1 + Math.sin(this.now * 6) * 0.08);
    if (r.position.distanceTo(this.pos) < 10) {
      r.scale.setScalar(1);
      this.burst(r.position, 0x6affb0, 20, 12, 2);
      this.chime(this.race.next);
      this.race.next++;
      if (this.race.next >= this.rings.length) this.endRace(true);
      else this.showRings();
    } else if (this.race.t <= 0) this.endRace(false);
  }

  private showRings() {
    const done = this.save.shards.includes("rings");
    this.rings.forEach((r, k) => {
      const m = r.material as THREE.MeshToonMaterial;
      if (done) r.visible = false;
      else if (this.race) {
        r.visible = k >= this.race.next;
        m.color.setHex(k === this.race.next ? 0xffe040 : 0xd8fff0);
        m.emissive.setHex(k === this.race.next ? 0xffa020 : 0x000000);
      } else {
        r.visible = k === 0;
        m.color.setHex(0x6affb0);
        m.emissive.setHex(0x20a060);
      }
    });
  }

  private endRace(won: boolean) {
    this.race = undefined;
    this.rings.forEach((r) => r.scale.setScalar(1));
    if (won) this.addShard("rings");
    else this.toast("⏰ Too slow! Fly back to the green start ring at Frostia to try again.");
    this.showRings();
  }

  // --- Crystals and hearts ------------------------------------------------------------------------

  private dropLoose(at: THREE.Vector3, heart: boolean) {
    const o = heart ? new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), toon(0xff4a6a, { emissive: 0xff2040, emissiveIntensity: 0.5 })) : this.crystalModel.clone();
    o.position.copy(at);
    this.scene.add(o);
    const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(10 + Math.random() * 15);
    this.loose.push({ o, vel: v, life: 40, heart });
  }

  private updatePickups(dt: number) {
    const mag = this.magnet();
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.m.rotation.y += dt * 2;
      const d = g.m.position.distanceTo(this.pos);
      if (d < mag) g.m.position.lerp(this.pos, Math.min(1, dt * 6));
      if (d < 4.5) {
        this.scene.remove(g.m);
        this.gems.splice(i, 1);
        this.save.taken.push(g.id);
        this.gotCrystal(g.m.position);
      }
    }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i];
      l.life -= dt;
      l.vel.multiplyScalar(Math.max(0, 1 - dt * 1.2));
      const d = l.o.position.distanceTo(this.pos);
      if (d < mag + 10) l.o.position.lerp(this.pos, Math.min(1, dt * 5));
      else l.o.position.addScaledVector(l.vel, dt);
      l.o.rotation.y += dt * 3;
      if (d < 4.5 || l.life <= 0) {
        this.scene.remove(l.o);
        this.loose.splice(i, 1);
        if (d >= 4.5) continue;
        if (l.heart) {
          this.hearts = Math.min(this.maxHearts(), this.hearts + 2);
          this.beep(660, 990, 0.2);
        } else this.gotCrystal(l.o.position);
      }
    }
    const beacon = this.scene.getObjectByName("beacon");
    if (beacon) beacon.scale.setScalar(1 + Math.sin(this.now * 3) * 0.3);
  }

  private gotCrystal(at: THREE.Vector3) {
    this.save.crystals++;
    this.spark(at, new THREE.Vector3(0, 5, 0), 0x6ae8ff, 4, 0.4);
    this.beep(1500, 2200, 0.06, "sine", 0.04);
  }

  // --- Sparkles and explosions --------------------------------------------------------------------

  private spark(at: THREE.Vector3, vel: THREE.Vector3, color: number, size: number, life: number) {
    const s = this.sparks[this.sparkIdx];
    this.sparkIdx = (this.sparkIdx + 1) % this.sparks.length;
    s.s.position.copy(at);
    s.vel.copy(vel);
    s.life = s.max = life;
    s.size = size;
    (s.s.material as THREE.SpriteMaterial).color.setHex(color);
    s.s.visible = true;
  }

  private burst(at: THREE.Vector3, color: number, n: number, speed: number, size: number) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      this.spark(at, v, color, size * (0.6 + Math.random() * 0.8), 0.5 + Math.random() * 0.6);
    }
  }

  private explode(at: THREE.Vector3, color: number) {
    this.burst(at, 0xffe080, 30, 30, 4);
    this.burst(at, color, 30, 20, 3);
    this.burst(at, 0xffa040, 20, 12, 5);
    this.beep(200, 40, 0.5, "sawtooth", 0.07);
  }

  private updateSparks(dt: number) {
    for (const s of this.sparks) {
      if (!s.s.visible) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.s.visible = false;
        continue;
      }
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
  private chime(k: number) {
    this.beep(523 * 2 ** (k / 12), 523 * 2 ** (k / 12) * 1.5, 0.25, "sine", 0.08);
  }
  private fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, f, 0.25, "triangle", 0.08), i * 120));
  }

  // --- Controls ----------------------------------------------------------------------------------

  private bindInput() {
    const cv = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      if (this.chatOpen) {
        // While typing, the arrow keys still steer.
        if (e.code.startsWith("Arrow")) {
          this.keys.add(e.code);
          e.preventDefault();
        }
        if (e.code === "Escape") this.closeChat();
        return;
      }
      if (this.playing && !this.paused && (e.code === "Enter" || e.code === "KeyC" || e.code === "Slash" || e.code === "KeyT")) {
        e.preventDefault();
        this.openChat();
        return;
      }
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (!this.playing) return;
      const num = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code);
      if (num >= 0 && !this.paused) this.switchShip(num);
      if ((e.code === "KeyL" || e.code === "Tab" || e.code === "KeyR") && !this.paused) {
        e.preventDefault();
        this.toggleLock();
      }
      if ((e.code === "KeyQ" || e.code === "KeyE") && !this.paused) this.barrelRoll(e.code === "KeyQ" ? 1 : -1);
      if ((e.code === "KeyP" || e.code === "Escape") && this.ui.win.style.display !== "flex") this.setPaused(!this.paused);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouseFire = false;
      this.freeLook = false;
    });
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("mousedown", (e) => {
      if (!this.playing || this.paused) return;
      if (this.chatOpen) this.closeChat();
      if (e.button === 1) {
        e.preventDefault();
        this.toggleLock();
        return;
      }
      if (e.button === 2) this.freeLook = true;
      else if (document.pointerLockElement !== cv) cv.requestPointerLock?.();
      else if (e.button === 0) this.mouseFire = true;
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 2) this.freeLook = false;
      else this.mouseFire = false;
    });
    cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.camDist = clamp(this.camDist * Math.exp(clamp(e.deltaY, -100, 100) * 0.0015), 12, 70);
    }, { passive: false });
    document.addEventListener("mousemove", (e) => {
      if (this.paused || !this.playing) return;
      if (this.freeLook) {
        this.lookYaw -= e.movementX * 0.006;
        this.lookPitch = clamp(this.lookPitch + e.movementY * 0.004, -0.9, 1.1);
        return;
      }
      if (document.pointerLockElement !== cv) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = clamp(this.pitch - e.movementY * 0.0018, -1.4, 1.4);
      this.turnSmooth = clamp(this.turnSmooth - e.movementX * 0.03, -1.2, 1.2);
      this.mouseIdle = 0;
    });
    let wasLocked = false;
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === cv;
      if (wasLocked && !locked && this.playing && !this.paused && !this.chatOpen) this.setPaused(true);
      wasLocked = locked;
    });
  }

  private setPaused(p: boolean) {
    if (this.chatOpen) this.closeChat(false);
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
      padding: "10px 18px", borderRadius: "14px", border: "3px solid #fff", background: disabled ? "#5a5a6a" : color, cursor: disabled ? "default" : "pointer",
      fontWeight: "900", fontSize: "18px", boxShadow: "0 4px 10px rgba(0,0,0,0.3)", opacity: disabled ? "0.7" : "1",
    }, html, parent);
    if (!disabled) b.addEventListener("click", on);
    return b;
  }

  private buildUi() {
    const panel = { position: "fixed", padding: "8px 12px", borderRadius: "14px", background: "rgba(10,15,40,0.6)", fontWeight: "900", fontSize: "19px", textShadow: "0 2px 3px rgba(0,0,0,0.6)", pointerEvents: "none" } as Partial<CSSStyleDeclaration>;
    this.ui.stats = this.el("div", { ...panel, top: "12px", left: "12px", lineHeight: "1.5", display: "none" });
    this.ui.goal = this.el("div", { ...panel, top: "12px", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "17px", maxWidth: "46vw", display: "none" });
    this.ui.race = this.el("div", { ...panel, top: "84px", left: "50%", transform: "translateX(-50%)", fontSize: "26px", background: "rgba(40,160,110,0.75)", display: "none" });
    this.ui.boss = this.el("div", { ...panel, bottom: "60px", left: "50%", transform: "translateX(-50%)", width: "min(520px, 80vw)", textAlign: "center", display: "none" });
    this.ui.energy = this.el("div", { position: "fixed", bottom: "22px", left: "50%", transform: "translateX(-50%)", width: "260px", height: "14px", borderRadius: "8px", background: "rgba(0,0,0,0.4)", border: "2px solid #fff", overflow: "hidden", display: "none", pointerEvents: "none" });
    this.el("div", { width: "100%", height: "100%", background: "linear-gradient(90deg,#ffd040,#fff4a0)" }, "", this.ui.energy);
    this.ui.toast = this.el("div", { ...panel, top: "34%", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "22px", maxWidth: "80vw", opacity: "0", transition: "opacity 0.3s", background: "rgba(20,20,60,0.8)" });
    this.ui.flash = this.el("div", { position: "fixed", inset: "0", background: "rgba(255,40,80,0.35)", opacity: "0", pointerEvents: "none" });
    this.ui.aim = this.el("div", { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%,-50%)", fontSize: "34px", opacity: "0.7", display: "none", pointerEvents: "none", textShadow: "0 0 4px #000" }, "⊹");
    this.ui.chatlog = this.el("div", { position: "fixed", left: "12px", bottom: "56px", maxWidth: "44vw", fontSize: "16px", fontWeight: "700", lineHeight: "1.5", padding: "8px 12px", borderRadius: "12px", background: "rgba(10,15,40,0.6)", opacity: "0", transition: "opacity 0.4s", pointerEvents: "none", textShadow: "0 1px 2px #000" });
    this.ui.chat = this.el("form", { position: "fixed", left: "50%", bottom: "70px", transform: "translateX(-50%)", display: "none", flexDirection: "column", gap: "8px", alignItems: "center", padding: "14px", borderRadius: "18px", background: "rgba(20,25,70,0.95)", border: "3px solid #8ad8ff", width: "min(560px, 92vw)" });
    this.el("div", { fontSize: "18px", fontWeight: "900" }, "💬 Talk to your team <small style='opacity:0.7'>(arrows still steer · Esc to close)</small>", this.ui.chat);
    const row = this.el("div", { display: "flex", gap: "8px", width: "100%" }, "", this.ui.chat);
    const input = this.el("input", { flex: "1", fontSize: "20px", padding: "8px 12px", borderRadius: "10px", border: "2px solid #8ad8ff", color: "#111", background: "#fff", userSelect: "text" }, "", row) as HTMLInputElement;
    input.placeholder = 'Try "split up" or "get together"';
    input.maxLength = 80;
    this.button(row, "📣 Send", () => {}, "#e8503a").setAttribute("type", "submit");
    const quick = this.el("div", { display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "center" }, "", this.ui.chat);
    for (const [label, said] of [["🔀 Split up", "split up"], ["🤝 Get together", "get together"], ["🌀 Do a trick", "do a trick"], ["👋 Hi", "hi team"]]) {
      const b = this.button(quick, label, () => {
        this.talk(said);
        this.closeChat();
      }, "#3a5ab8");
      b.setAttribute("type", "button");
      b.style.fontSize = "15px";
      b.style.padding = "6px 12px";
    }
    this.ui.chat.addEventListener("submit", (e) => {
      e.preventDefault();
      const said = input.value.trim();
      input.value = "";
      if (said) this.talk(said);
      this.closeChat();
    });
    this.ui.chatInput = input;
    this.ui.lock = this.el("div", { position: "fixed", left: "0", top: "0", transform: "translate(-50%,-50%)", display: "none", pointerEvents: "none", textAlign: "center", color: "#ff4a5a", fontWeight: "900", fontSize: "15px", textShadow: "0 0 4px #000" });
    this.ui.marker = this.el("div", { position: "fixed", left: "0", top: "0", transform: "translate(-50%,-50%)", fontSize: "16px", fontWeight: "900", textAlign: "center", display: "none", pointerEvents: "none", textShadow: "0 0 4px #000, 0 0 8px #000" });
    const rc = document.createElement("canvas");
    rc.width = rc.height = 180;
    Object.assign(rc.style, { position: "fixed", top: "12px", right: "12px", width: "180px", height: "180px", borderRadius: "50%", border: "4px solid #8ad8ff", background: "rgba(10,20,50,0.6)", display: "none", pointerEvents: "none" });
    document.body.appendChild(rc);
    this.ui.radar = rc;
    this.radar = rc.getContext("2d")!;

    this.ui.title = this.el("div", { position: "fixed", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "linear-gradient(rgba(10,10,40,0.3), rgba(10,10,40,0.7))", textAlign: "center" });
    this.renderTitle();
    this.ui.pause = this.el("div", { position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "center", background: "rgba(5,10,30,0.6)" });
    this.ui.win = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "rgba(80,40,160,0.45)", textAlign: "center" });
  }

  private renderTitle() {
    const t = this.ui.title;
    t.innerHTML = "";
    this.el("div", { fontSize: "72px", fontWeight: "900", textShadow: "0 4px 12px rgba(80,160,255,0.8)" }, "🚀 Star Rangers", t);
    const n = this.save.shards.length;
    this.el("div", { fontSize: "21px", maxWidth: "660px", textShadow: "0 2px 4px #000" }, n || this.save.crystals
      ? `Welcome back, Ranger! You have <b>${n}/6</b> Star Shards and <b>${this.save.crystals}</b> 🔷 crystals.`
      : "Aliens are invading the galaxy! Fly to <b>6 planets</b>, finish each planet's mission to win a ⭐ <b>Star Shard</b>, then find and destroy the <b>Alien Mothership</b>!", t);
    this.el("div", { fontSize: "16px", lineHeight: "1.7", background: "rgba(0,0,0,0.4)", padding: "10px 18px", borderRadius: "14px" },
      "🖱️ <b>Mouse</b> steers (click to grab it) · <b>A/D</b> turn · <b>⬆️⬇️</b> up/down · <b>W</b> faster · <b>S</b> slower<br>🔫 <b>Space</b>, <b>Click</b> or <b>F</b> shoot · 💨 <b>Shift</b> boost · 🌀 <b>Q/E</b> barrel roll (dodges attacks!)<br>🎯 <b>L</b>, <b>R</b>, <b>Tab</b> or <b>middle mouse</b> lock on · 💬 <b>Enter</b> or <b>C</b> talk to your team<br>🚀 <b>1</b> Ranger · <b>2</b> Zoomer · <b>3</b> Tank · <b>4</b> Twin-Star · <b>Right mouse</b> look around · ⏸️ <b>Esc</b> or <b>P</b> pause", t);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", t);
    this.button(row, n || this.save.crystals ? "▶️ Continue" : "▶️ Play!", () => this.start(), "#e8503a").style.fontSize = "28px";
    this.button(row, "🛒 Hangar &amp; Shop", () => {
      this.ui.title.style.display = "none";
      this.ui.pause.style.display = "flex";
      this.renderPause(true);
    }, "#c8783a").style.fontSize = "22px";
    this.button(row, "🏠 All games", () => (location.search = ""), "#4a7ae8");
    this.el("div", { fontSize: "14px", opacity: "0.8", marginTop: "6px" }, `🔖 ${VERSION}`, t);
  }

  private start() {
    this.playing = true;
    this.ui.title.style.display = "none";
    for (const k of ["stats", "goal", "energy", "radar", "aim"]) this.ui[k].style.display = "block";
    this.renderer.domElement.requestPointerLock?.();
    this.beep(400, 800, 0.2);
    this.toast(this.save.shards.length ? "🚀 Welcome back, Ranger!" : "🚀 Follow the 🎯 marker to your first planet!", 4500);
  }

  private goTitle() {
    this.writeSave();
    if (this.chatOpen) this.closeChat(false);
    this.paused = false;
    this.playing = false;
    this.ui.pause.style.display = "none";
    for (const w of this.team) w.label.style.display = "none";
    this.ui.chatlog.style.opacity = "0";
    for (const k of ["stats", "goal", "energy", "radar", "aim", "race", "boss", "marker", "lock"]) this.ui[k].style.display = "none";
    if (document.pointerLockElement) document.exitPointerLock();
    this.renderTitle();
    this.ui.title.style.display = "flex";
  }

  private renderPause(fromTitle: boolean) {
    const p = this.ui.pause;
    p.innerHTML = "";
    const box = this.el("div", { width: "min(780px, 94vw)", maxHeight: "90vh", overflowY: "auto", padding: "20px", borderRadius: "22px", background: "rgba(20,25,70,0.96)", display: "flex", flexDirection: "column", gap: "12px", border: "3px solid #8ad8ff" }, "", p);
    this.el("div", { fontSize: "32px", fontWeight: "900", textAlign: "center" }, `${fromTitle ? "🛒 Hangar" : "⏸️ Paused"} · 🔷 ${this.save.crystals} · ⭐ ${this.save.shards.length}/6`, box);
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
      this.button(top, "▶️ Play!", () => {
        this.ui.pause.style.display = "none";
        this.start();
      }, "#e8503a");
    } else {
      this.button(top, "▶️ Keep flying", () => {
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

    if (!fromTitle) {
      this.el("div", { fontSize: "24px", fontWeight: "900" }, `📣 Talk to your team <small style="font-size:15px">(they're ${this.save.team === "split" ? "split up and hunting aliens" : "flying with you"} · press Enter or C while flying to type)</small>`, box);
      const tr = this.el("div", { display: "flex", gap: "8px", flexWrap: "wrap" }, "", box);
      this.button(tr, "🤝 Get together", () => {
        this.talk("get together");
        again();
      }, this.save.team === "together" ? "#3a9a6a" : "#3a5ab8");
      this.button(tr, "🔀 Split up", () => {
        this.talk("split up");
        again();
      }, this.save.team === "split" ? "#3a9a6a" : "#3a5ab8");
      this.button(tr, "🌀 Do a trick", () => this.talk("do a trick"), "#3a5ab8");
    }
    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🗺️ Missions", box);
    const ms = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "6px" }, "", box);
    for (const pl of PLANETS) {
      const done = this.save.shards.includes(pl.mission);
      const locked = pl.mission === "mother" && this.save.shards.length < 5 && !done;
      this.el("div", { padding: "8px", borderRadius: "10px", background: done ? "rgba(60,160,90,0.5)" : "rgba(255,255,255,0.08)", fontSize: "14px" }, `${done ? "⭐" : locked ? "🔒" : "🎯"} <b>${pl.emoji} ${pl.name}</b><br>${locked ? "Get 5 Star Shards first" : pl.task}`, ms);
    }

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🚀 Your Ships <small style=\"font-size:15px\">(all free! press 1-4 while flying)</small>", box);
    const ships = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: "8px" }, "", box);
    SHIP_KINDS.forEach((k, i) => {
      const b = this.button(ships, `${i + 1}. ${k.emoji} ${k.name}<br><small>${k.what}</small>`, () => {
        this.switchShip(i);
        again();
      }, "#2a4a8a");
      b.style.fontSize = "15px";
      if (this.save.kind === i) b.style.outline = "4px solid #ffe040";
    });

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🛒 Upgrades", box);
    const ups = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px" }, "", box);
    for (const u of UPGRADES) {
      const lv = this.lv(u.id), max = lv >= u.costs.length, cost = u.costs[lv];
      this.button(ups, `${u.emoji} ${u.name} <span style="opacity:0.8">${"●".repeat(lv)}${"○".repeat(u.costs.length - lv)}</span><br><small>${u.what}</small><br>${max ? "✅ MAX" : `🔷 ${cost}`}`, () => {
        this.save.crystals -= cost;
        this.save.upg[u.id] = lv + 1;
        if (u.id === "armor") this.hearts += 2;
        this.fanfare();
        this.writeSave();
        again();
      }, "#c8783a", max || this.save.crystals < cost).style.fontSize = "15px";
    }

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🎨 Paint jobs", box);
    const sk = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "8px" }, "", box);
    SHIP_PAINTS.forEach((s, i) => {
      const owned = this.save.owned.includes(i), on = this.save.paint === i;
      const b = this.button(sk, `${s.emoji} ${s.name}<br><small>${on ? "✅ On" : owned ? "Tap to use" : `🔷 ${s.cost}`}</small>`, () => {
        if (!owned) {
          this.save.crystals -= s.cost;
          this.save.owned.push(i);
        }
        this.save.paint = i;
        this.makeShip();
        this.writeSave();
        again();
      }, `#${s.body.toString(16).padStart(6, "0")}`, !owned && this.save.crystals < s.cost);
      b.style.fontSize = "15px";
      b.style.color = s.body > 0xb00000 && s.name !== "Fire Hawk" ? "#222" : "#fff";
      if (on) b.style.outline = "4px solid #ffe040";
    });
    this.el("div", { fontSize: "15px", opacity: "0.85", lineHeight: "1.6" }, "❤️ Fly close to your space station to heal. 🔷 Collect crystals floating in space and from aliens you beat.", box);
  }

  private showWin() {
    const w = this.ui.win;
    w.style.display = "flex";
    w.innerHTML = "";
    if (document.pointerLockElement) document.exitPointerLock();
    this.paused = true;
    this.el("div", { fontSize: "64px", fontWeight: "900", textShadow: "0 4px 12px #000" }, "🎉 YOU SAVED THE GALAXY! 🎉", w);
    this.el("div", { fontSize: "24px", maxWidth: "640px", textShadow: "0 2px 4px #000" }, "You got all 6 Star Shards and destroyed the Alien Mothership. You're the best Star Ranger ever! 🚀⭐", w);
    this.button(w, "🚀 Keep flying", () => {
      w.style.display = "none";
      this.paused = false;
      this.renderer.domElement.requestPointerLock?.();
    }, "#e8503a").style.fontSize = "24px";
  }

  private toastT?: number;
  private toast(msg: string, ms = 3500) {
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

  /** The next thing to do: the nearest planet with an unfinished mission. */
  private nextGoal(): { name: string; at: THREE.Vector3; text: string } | undefined {
    let best: { name: string; at: THREE.Vector3; text: string } | undefined, bd = Infinity;
    for (const pl of this.planets) {
      const m = pl.def.mission;
      if (this.save.shards.includes(m)) continue;
      if (m === "mother" && this.save.shards.length < 5) continue;
      let at = pl.pos, text = pl.def.task;
      if (m === "rocks") text += ` (${this.save.rocks.length}/8)`;
      if (m === "saucers") text += ` (${this.save.saucers.length}/6)`;
      if (m === "rescue") {
        text += ` (${this.save.rescued.length}/4)`;
        if (this.astronauts[0]) at = this.astronauts.reduce((a, b) => (a.g.position.distanceTo(this.pos) < b.g.position.distanceTo(this.pos) ? a : b)).g.position;
      }
      if (m === "rings") at = this.race ? this.rings[this.race.next].position : this.rings[0].position;
      if ((m === "warship" || m === "mother") && this.boss) at = this.boss.rig.root.position;
      const d = at.distanceTo(this.pos);
      if (d < bd) {
        bd = d;
        best = { name: `${pl.def.emoji} ${pl.def.name}`, at, text };
      }
    }
    return best;
  }

  private updateHud() {
    const max = this.maxHearts(), h = Math.max(0, this.hearts), k = this.kind();
    this.ui.stats.innerHTML = `${k.emoji} ${k.name} <small style="opacity:0.8">(1-4 to switch)</small><br>❤️ ${h}/${max} <span style="display:inline-block;width:110px;height:12px;border-radius:6px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${(h / max) * 100}%;background:linear-gradient(90deg,#ff3a5a,#ff8aa0)"></span></span><br>🔷 ${this.save.crystals} &nbsp; ⭐ ${this.save.shards.length}/6<br><small>${this.save.team === "split" ? "🔀 Team: split up" : "🤝 Team: together"} · 💬 Enter</small><br><small>🚀 ${Math.round(this.speed)} m/s</small>`;
    (this.ui.energy.firstChild as HTMLElement).style.width = `${(this.energy / this.maxEnergy()) * 100}%`;
    if (this.race) {
      this.ui.race.style.display = "block";
      this.ui.race.innerHTML = `❄️ Ring ${this.race.next}/10 · ⏱️ ${this.race.t.toFixed(1)}s`;
    } else this.ui.race.style.display = "none";
    if (this.boss && this.boss.rig.root.position.distanceTo(this.pos) < 500) {
      const b = this.boss, total = b.hp.reduce((a, c) => a + c, 0), full = b.hp.length * (b.kind === "warship" ? 15 : 40);
      this.ui.boss.style.display = "block";
      this.ui.boss.innerHTML = `${b.kind === "warship" ? "⚔️ Alien Warship" : "👾 ALIEN MOTHERSHIP"} · shoot the glowing red cores!<div style="margin-top:6px;height:16px;border-radius:8px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden"><div style="height:100%;width:${(total / full) * 100}%;background:linear-gradient(90deg,#a040ff,#ff4060)"></div></div>`;
    } else this.ui.boss.style.display = "none";

    // The goal: text at the top and a marker on the screen that points to it.
    const g = this.nextGoal();
    if (g) {
      const d = Math.round(g.at.distanceTo(this.pos));
      this.ui.goal.innerHTML = `🎯 ${g.name}: ${g.text}`;
      const v = g.at.clone().project(this.camera);
      const behind = v.z > 1;
      let x = v.x, y = v.y;
      if (behind) {
        x = -x;
        y = -y;
      }
      const edge = behind || Math.abs(x) > 0.92 || Math.abs(y) > 0.88;
      if (edge) {
        const s = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.88, 0.0001);
        x /= s;
        y /= s;
      }
      const m = this.ui.marker;
      m.style.display = "block";
      m.style.left = `${(x * 0.5 + 0.5) * window.innerWidth}px`;
      m.style.top = `${(-y * 0.5 + 0.5) * window.innerHeight}px`;
      m.innerHTML = `<div style="font-size:${edge ? 30 : 26}px">${edge ? "➤" : "🎯"}</div>${g.name}<br>${d} m`;
      m.firstElementChild!.setAttribute("style", `font-size:${edge ? 30 : 26}px;display:inline-block;transform:rotate(${edge ? Math.atan2(-y, x) : 0}rad)`);
    } else {
      this.ui.goal.innerHTML = this.save.won ? "🎉 You saved the galaxy! Fly around and have fun!" : "";
      this.ui.marker.style.display = "none";
    }
    this.drawLock();
    this.drawRadar(g?.at);
  }

  private drawRadar(goal?: THREE.Vector3) {
    const c = this.radar, S = 180, R = 86, range = 1600;
    c.clearRect(0, 0, S, S);
    c.strokeStyle = "rgba(138,216,255,0.35)";
    c.lineWidth = 1;
    for (const rr of [R / 3, (R * 2) / 3]) {
      c.beginPath();
      c.arc(S / 2, S / 2, rr, 0, Math.PI * 2);
      c.stroke();
    }
    // Turn the world so "up" on the radar is the way you're flying.
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const toRadar = (p: THREE.Vector3) => {
      const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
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
    const dot = (p: THREE.Vector3, r: number, col: string) => {
      const [x, y] = toRadar(p);
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    };
    for (const pl of this.planets) dot(pl.pos, Math.max(3, pl.def.r / 40), `#${pl.def.colors[1].toString(16).padStart(6, "0")}`);
    dot(new THREE.Vector3(), 4, "#ffffff");
    for (const s of this.saucers) dot(s.g.position, 2.2, "#ff5a5a");
    for (const f of this.fighters) dot(f.g.position, 2.2, "#ff9a30");
    if (this.boss) dot(this.boss.rig.root.position, 5, "#c040ff");
    for (const w of this.team) dot(w.rig.root.position, 3, "#6aff8a");
    const lk = this.lockTarget();
    if (lk) {
      const [x, y] = toRadar(lk.p);
      c.strokeStyle = "#ff4a5a";
      c.lineWidth = 2;
      c.strokeRect(x - 5, y - 5, 10, 10);
    }
    if (goal) dot(goal, 4, "#ffe040");
    c.fillStyle = "#8ad8ff";
    c.beginPath();
    c.moveTo(S / 2, S / 2 - 8);
    c.lineTo(S / 2 + 6, S / 2 + 6);
    c.lineTo(S / 2 - 6, S / 2 + 6);
    c.closePath();
    c.fill();
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
