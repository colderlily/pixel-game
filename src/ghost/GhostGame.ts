// Ghost Hunt: explore dark spooky houses with a flashlight. Shine it on ghosts to stun them,
// then suck them up with your Ghost Vac. Clear a room and its lights come back on.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const CELL = 3; // Size of one map square, in meters.
const WALL_H = 3.4;
const EYE = 1.6;
const SAVE_KEY = "ghost-hunt-save";
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

type GhostKind = "wisp" | "goon" | "speedy" | "big" | "sneaky";
const GHOSTS: Record<GhostKind, { hp: number; speed: number; color: number; size: number; coins: number; dmg: number; name: string }> = {
  wisp: { hp: 1.5, speed: 1.6, color: 0x8ae8ff, size: 0.6, coins: 5, dmg: 1, name: "Wisp" },
  goon: { hp: 3, speed: 2.2, color: 0x8aff9a, size: 0.9, coins: 10, dmg: 1, name: "Goon Ghost" },
  speedy: { hp: 2.2, speed: 4.2, color: 0xffa8f0, size: 0.7, coins: 12, dmg: 1, name: "Speedy" },
  big: { hp: 6, speed: 1.4, color: 0xffa060, size: 1.5, coins: 25, dmg: 2, name: "Big Boo-ster" },
  sneaky: { hp: 3, speed: 2.4, color: 0xc89aff, size: 0.85, coins: 15, dmg: 1, name: "Sneaky (only shows in your light!)" },
};

// Houses. '#' wall, '+' door, '@' where you start, letters are rooms.
interface House { name: string; emoji: string; map: string[]; ghosts: Record<string, GhostKind[]>; wall: number; floor: number }
const HOUSES: House[] = [
  {
    name: "Creaky Cottage", emoji: "🏚️", wall: 0x8a6a5a, floor: 0x6a4a3a,
    map: [
      "###########",
      "#aaaa+bbbb#",
      "#aaaa#bbbb#",
      "#a@aa#bbbb#",
      "##+####+###",
      "#cccc+dddd#",
      "#cccc#dddd#",
      "#cccc#dddd#",
      "###########",
    ],
    ghosts: { a: ["wisp"], b: ["wisp", "wisp"], c: ["goon", "wisp"], d: ["goon", "speedy"] },
  },
  {
    name: "Haunted Mansion", emoji: "🏰", wall: 0x5a4a7a, floor: 0x4a2a2a,
    map: [
      "#################",
      "#aaaaa+bbbbb#ccc#",
      "#aaaaa#bbbbb#ccc#",
      "#aa@aa#bbbbb+ccc#",
      "#aaaaa#bbbbb#ccc#",
      "###+#####+#####+#",
      "#ddd#eeeeeee#fff#",
      "#ddd+eeeeeee+fff#",
      "#ddd#eeeeeee#fff#",
      "#####eeeeeee###+#",
      "#ggg+eeeeeee#hhh#",
      "#ggg#########hhh#",
      "#################",
    ],
    ghosts: { a: ["wisp", "goon"], b: ["goon", "speedy"], c: ["sneaky"], d: ["goon", "goon"], e: ["big", "wisp", "wisp"], f: ["speedy", "sneaky"], g: ["goon", "speedy"], h: ["big", "sneaky"] },
  },
  {
    name: "Spooky Castle", emoji: "🦇", wall: 0x5a5a6a, floor: 0x3a3a46,
    map: [
      "###################",
      "#aaaa#bbbbbbb#cccc#",
      "#aaaa+bbbbbbb+cccc#",
      "#a@aa#bbbbbbb#cccc#",
      "#aaaa#bbbbbbb#cccc#",
      "##+######+######+##",
      "#dddddd#eee#ffffff#",
      "#dddddd+eee+ffffff#",
      "#dddddd#eee#ffffff#",
      "###+#####+######+##",
      "#ggg#hhhhhhhhh#iii#",
      "#ggg+hhhhhhhhh+iii#",
      "#ggg#hhhhhhhhh#iii#",
      "#ggg#hhhhhhhhh#iii#",
      "###################",
    ],
    ghosts: { a: ["goon", "speedy"], b: ["big", "goon", "goon"], c: ["sneaky", "sneaky"], d: ["speedy", "speedy", "goon"], e: ["big"], f: ["sneaky", "goon", "speedy"], g: ["big", "wisp"], h: ["big", "big", "speedy", "sneaky"], i: ["sneaky", "speedy", "goon"] },
  },
];

interface Upgrade { id: "vac" | "light" | "heart"; emoji: string; name: string; what: string; max: number; cost: (l: number) => number }
const UPGRADES: Upgrade[] = [
  { id: "vac", emoji: "🌀", name: "Stronger Vac", what: "Suck up ghosts faster", max: 3, cost: (l) => 40 + l * 40 },
  { id: "light", emoji: "🔦", name: "Wide Flashlight", what: "Bigger beam that stuns faster", max: 3, cost: (l) => 35 + l * 35 },
  { id: "heart", emoji: "❤️", name: "Extra Heart", what: "+1 heart", max: 3, cost: (l) => 30 + l * 30 },
];
interface Save { unlocked: number; coins: number; vac: number; light: number; heart: number; caught: number }
function loadSave(): Save {
  const base: Save = { unlocked: 0, coins: 0, vac: 0, light: 0, heart: 0, caught: 0 };
  try { return { ...base, ...JSON.parse(localStorage.getItem(SAVE_KEY) ?? "{}") }; } catch { return base; }
}

interface Room { id: string; cells: [number, number][]; mats: THREE.MeshLambertMaterial[]; lit: number; visited: boolean; cleared: boolean; lamp: THREE.Mesh | null; center: THREE.Vector3 }
interface Door { c: number; r: number; rooms: string[]; mesh: THREE.Mesh; open: boolean; t: number }
interface Furn { x: number; z: number; rad: number; mesh: THREE.Group; searched: boolean; shake: number }
interface Ghost {
  kind: GhostKind; room: string; g: THREE.Group; body: THREE.MeshBasicMaterial; eyes: THREE.Mesh[]; pos: THREE.Vector3;
  hp: number; lightT: number; stun: number; vel: THREE.Vector3; target: THREE.Vector3; t: number; hitCd: number; caughtT: number; spawnT: number;
}

function buildGhost(kind: GhostKind): { g: THREE.Group; body: THREE.MeshBasicMaterial; eyes: THREE.Mesh[] } {
  const info = GHOSTS[kind];
  const g = new THREE.Group();
  const body = new THREE.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.3, depthWrite: false });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 14), body);
  head.position.y = 0.3;
  g.add(head);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.0, 18, 1, true).rotateX(Math.PI), body);
  tail.position.y = -0.2;
  g.add(tail);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), body);
    arm.position.set(s * 0.52, 0.05, 0.1);
    g.add(arm);
  }
  const dark = new THREE.MeshBasicMaterial({ color: 0x1a0a2a });
  const eyes: THREE.Mesh[] = [];
  for (const x of [-0.17, 0.17]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), dark);
    e.position.set(x, 0.42, 0.43);
    e.scale.set(1, 1.5, 0.5);
    g.add(e);
    eyes.push(e);
  }
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 6), dark);
  mouth.position.set(0, 0.18, 0.46);
  mouth.scale.set(1.2, 0.8, 0.4);
  g.add(mouth);
  if (kind === "big") {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.22, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23a, side: THREE.DoubleSide }));
    crown.position.y = 0.85;
    g.add(crown);
  }
  g.scale.setScalar(info.size);
  return { g, body, eyes };
}

export class GhostGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
  private flash = new THREE.SpotLight(0xfff4d8, 5, 24, 0.42, 0.45, 0);
  private save = loadSave();
  private state: "menu" | "play" | "paused" | "done" = "menu";
  private houseIdx = 0;
  private house!: House;
  private grid: string[] = [];
  private world = new THREE.Group();
  private rooms = new Map<string, Room>();
  private doors: Door[] = [];
  private furn: Furn[] = [];
  private ghosts: Ghost[] = [];
  private bits: { m: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];
  private pos = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private hp = 3;
  private hurtT = 0;
  private sucking = false;
  private mouseLeft = false;
  private keys = new Set<string>();
  private time = 0;
  private last = performance.now();
  private houseCoins = 0;
  private caughtHere = 0;
  private totalHere = 0;
  private curRoom = "";
  private tipsShown = new Set<string>();
  private audio: AudioContext | null = null;
  private vac!: THREE.Group;
  private vacNozzle!: THREE.Object3D;
  private ui = {} as { hud: HTMLDivElement; hearts: HTMLDivElement; coins: HTMLDivElement; count: HTMLDivElement; toast: HTMLDivElement; bar: HTMLDivElement; barFill: HTMLDivElement; barName: HTMLDivElement; red: HTMLDivElement; menu: HTMLDivElement; help: HTMLDivElement; prompt: HTMLDivElement };
  private toastT = 0;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(1);
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.background = new THREE.Color(0x05040a);
    this.scene.fog = new THREE.Fog(0x05040a, 6, 30);
    this.scene.add(new THREE.HemisphereLight(0x5a6aa8, 0x1a1020, 0.35));
    this.scene.add(this.camera);
    this.camera.add(this.flash);
    this.flash.position.set(0.25, -0.25, 0);
    this.flash.target.position.set(0, 0, -10);
    this.camera.add(this.flash.target);
    this.buildTools();
    this.scene.add(this.world);
    this.buildUi();
    this.addInput();
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.loadHouse(0);
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- Saving and upgrades ---
  private store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* blocked */ } }
  private maxHp() { return 3 + this.save.heart; }
  private beamAngle() { return 0.32 + this.save.light * 0.06; }
  private vacPower() { return 1.2 + this.save.vac * 0.6; }

  // --- Sound: soft and quiet ---
  private wake() {
    if (!this.audio) { try { this.audio = new AudioContext(); } catch { return; } }
    if (this.audio.state === "suspended") void this.audio.resume();
  }
  private beep(f: number, to: number, dur: number, vol = 0.06, delay = 0) {
    const a = this.audio;
    if (!a || a.state !== "running") return;
    const t0 = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur);
  }
  private jingle(notes: number[], gap = 0.1) { notes.forEach((n, i) => this.beep(n, n, 0.22, 0.05, i * gap)); }

  // --- Your tools: flashlight and Ghost Vac, held in front of the camera ---
  private buildTools() {
    const torch = new THREE.Group();
    const metal = new THREE.MeshLambertMaterial({ color: 0x4a4a5a, emissive: 0x15151a });
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.4, 10).rotateX(Math.PI / 2), metal);
    torch.add(t);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), new THREE.MeshBasicMaterial({ color: 0xfff4c8 }));
    lens.position.z = -0.201;
    lens.rotation.y = Math.PI;
    torch.add(lens);
    torch.position.set(0.32, -0.28, -0.55);
    this.camera.add(torch);
    this.vac = new THREE.Group();
    const green = new THREE.MeshLambertMaterial({ color: 0x3aa84a, emissive: 0x0a2a10 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.7, 12).rotateX(Math.PI / 2), green);
    this.vac.add(tube);
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.16, 14).rotateX(Math.PI / 2), metal);
    mouth.position.z = -0.42;
    this.vac.add(mouth);
    this.vacNozzle = new THREE.Object3D();
    this.vacNozzle.position.z = -0.5;
    this.vac.add(this.vacNozzle);
    this.vac.position.set(-0.3, -0.3, -0.6);
    this.vac.rotation.y = -0.08;
    this.camera.add(this.vac);
  }

  // --- Building a house ---
  private cell(c: number, r: number) { return this.grid[r]?.[c] ?? "#"; }
  private worldOf(c: number, r: number) { return new THREE.Vector3(c * CELL + CELL / 2, 0, r * CELL + CELL / 2); }
  private cellOf(x: number, z: number): [number, number] { return [Math.floor(x / CELL), Math.floor(z / CELL)]; }
  private loadHouse(i: number) {
    this.houseIdx = i;
    this.house = HOUSES[i];
    this.scene.remove(this.world);
    this.world = new THREE.Group();
    this.scene.add(this.world);
    for (const g of this.ghosts) this.scene.remove(g.g);
    for (const b of this.bits) this.scene.remove(b.m);
    this.ghosts = []; this.bits = []; this.rooms.clear(); this.doors = []; this.furn = [];
    let start: [number, number] = [1, 1];
    this.grid = this.house.map.map((row, r) => {
      const at = row.indexOf("@");
      if (at >= 0) { start = [at, r]; return row.replace("@", row[at - 1]); }
      return row;
    });
    // Rooms.
    this.grid.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === "#" || ch === "+") return;
      if (!this.rooms.has(ch)) {
        const floor = new THREE.MeshLambertMaterial({ color: this.house.floor });
        const wall = new THREE.MeshLambertMaterial({ color: new THREE.Color(this.house.wall).offsetHSL(rand(-0.06, 0.06), 0, rand(-0.05, 0.05)) });
        const ceil = new THREE.MeshLambertMaterial({ color: 0x3a3440 });
        this.rooms.set(ch, { id: ch, cells: [], mats: [floor, wall, ceil], lit: 0, visited: false, cleared: false, lamp: null, center: new THREE.Vector3() });
      }
      this.rooms.get(ch)!.cells.push([c, r]);
    }));
    for (const room of this.rooms.values()) this.buildRoom(room, start);
    // Doors.
    this.grid.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch !== "+") return;
      const ns = [this.cell(c - 1, r), this.cell(c + 1, r), this.cell(c, r - 1), this.cell(c, r + 1)].filter((x) => x !== "#" && x !== "+");
      const across = this.cell(c - 1, r) !== "#";
      const p = this.worldOf(c, r);
      const parts = new THREE.Group();
      const doorMat = new THREE.MeshLambertMaterial({ color: 0x5a3a2a, emissive: 0x0a0505 });
      const floorMat = new THREE.MeshLambertMaterial({ color: this.house.floor });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2), floorMat);
      fl.position.copy(p);
      parts.add(fl);
      // Side walls of the doorway.
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(across ? CELL : 0.6, WALL_H, across ? 0.6 : CELL), new THREE.MeshLambertMaterial({ color: this.house.wall }));
        w.position.set(p.x + (across ? 0 : s * (CELL / 2 - 0.3)), WALL_H / 2, p.z + (across ? s * (CELL / 2 - 0.3) : 0));
        parts.add(w);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.8, CELL), new THREE.MeshLambertMaterial({ color: this.house.wall }));
      top.position.set(p.x, WALL_H - 0.4, p.z);
      parts.add(top);
      this.world.add(parts);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(across ? 0.15 : CELL - 1.2, WALL_H - 0.8, across ? CELL - 1.2 : 0.15), doorMat);
      mesh.position.set(p.x, (WALL_H - 0.8) / 2, p.z);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd23a }));
      knob.position.set(across ? 0.1 : 0.35, 0, across ? 0.35 : 0.1);
      mesh.add(knob);
      const knob2 = knob.clone();
      knob2.position.set(across ? -0.1 : 0.35, 0, across ? 0.35 : -0.1);
      mesh.add(knob2);
      this.world.add(mesh);
      this.doors.push({ c, r, rooms: ns, mesh, open: false, t: 0 });
    }));
    this.pos.copy(this.worldOf(start[0], start[1]));
    this.yaw = 0;
    this.pitch = 0;
    this.totalHere = Object.values(this.house.ghosts).reduce((n, l) => n + l.length, 0);
    this.caughtHere = 0;
  }
  private buildRoom(room: Room, start: [number, number]) {
    const [floor, wall, ceil] = room.mats;
    const geos = { floor: [] as THREE.BufferGeometry[], wall: [] as THREE.BufferGeometry[], ceil: [] as THREE.BufferGeometry[] };
    const set = new Set(room.cells.map(([c, r]) => `${c},${r}`));
    for (const [c, r] of room.cells) {
      const p = this.worldOf(c, r);
      room.center.add(p);
      geos.floor.push(new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2).translate(p.x, 0, p.z));
      geos.ceil.push(new THREE.PlaneGeometry(CELL, CELL).rotateX(Math.PI / 2).translate(p.x, WALL_H, p.z));
      // A wall on every side that touches a wall or door square.
      for (const [dc, dr, ry] of [[1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, Math.PI], [0, -1, 0]] as const) {
        const n = this.cell(c + dc, r + dr);
        if (n !== "#" && n !== "+" && set.has(`${c + dc},${r + dr}`)) continue;
        if (n !== "#" && n !== "+") continue;
        const g = new THREE.PlaneGeometry(CELL, WALL_H).rotateY(ry).translate(p.x + (dc * CELL) / 2, WALL_H / 2, p.z + (dr * CELL) / 2);
        geos.wall.push(g);
        // Wood trim along the bottom of the wall.
        if (n === "#" && Math.random() < 0.18) this.painting(room, p.x + (dc * CELL) / 2 - dc * 0.02, p.z + (dr * CELL) / 2 - dr * 0.02, ry);
      }
    }
    room.center.divideScalar(room.cells.length);
    for (const [k, mat] of [["floor", floor], ["wall", wall], ["ceil", ceil]] as const) {
      const m = new THREE.Mesh(mergeGeometries(geos[k])!, mat);
      this.world.add(m);
    }
    // Floor boards.
    const boards = new THREE.MeshLambertMaterial({ color: new THREE.Color(this.house.floor).multiplyScalar(0.8) });
    room.mats.push(boards);
    const bg: THREE.BufferGeometry[] = [];
    for (const [c, r] of room.cells) { const p = this.worldOf(c, r); for (let k = 0; k < 3; k++) bg.push(new THREE.PlaneGeometry(CELL, 0.04).rotateX(-Math.PI / 2).translate(p.x, 0.005, p.z - CELL / 2 + k * 1 + 0.5)); }
    this.world.add(new THREE.Mesh(mergeGeometries(bg)!, boards));
    // A chandelier that lights up once the room is clear.
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: 0x2a2a2a }));
    lamp.position.set(room.center.x, WALL_H - 0.6, room.center.z);
    this.world.add(lamp);
    room.lamp = lamp;
    // Furniture against the walls, not in front of doors.
    const edge = room.cells.filter(([c, r]) => {
      if (c === start[0] && r === start[1]) return false;
      const ns = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, dr]) => this.cell(c + dc, r + dr));
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([dc, dr]) => this.cell(c + dc, r + dr) === "+");
      return !near && ns.includes("#");
    });
    const n = Math.max(1, Math.round(edge.length / 3));
    for (let k = 0; k < n && edge.length; k++) {
      const [c, r] = edge.splice(Math.floor(Math.random() * edge.length), 1)[0];
      let dc = 0, dr = 0;
      if (this.cell(c + 1, r) === "#") dc = 1; else if (this.cell(c - 1, r) === "#") dc = -1; else if (this.cell(c, r + 1) === "#") dr = 1; else dr = -1;
      const p = this.worldOf(c, r);
      this.furniture(room, p.x + dc * 0.6, p.z + dr * 0.6, Math.atan2(-dc, -dr));
    }
  }
  private painting(room: Room, x: number, z: number, ry: number) {
    const frame = new THREE.MeshLambertMaterial({ color: 0xa8842a });
    const art = new THREE.MeshLambertMaterial({ color: pick([0x3a5a8a, 0x8a3a3a, 0x3a7a4a, 0x6a4a8a]) });
    room.mats.push(frame, art);
    const g = new THREE.Group();
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.06), frame);
    g.add(f);
    const a = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.05), art);
    a.position.z = 0.035;
    g.add(a);
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.06, 8), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }));
    eye.position.set(0, 0.15, 0.04);
    g.add(eye);
    g.position.set(x, 1.9, z);
    g.rotation.y = ry;
    this.world.add(g);
  }
  private furniture(room: Room, x: number, z: number, ry: number) {
    const wood = new THREE.MeshLambertMaterial({ color: pick([0x6a4a2a, 0x5a3a1a, 0x7a5a3a]) });
    const cloth = new THREE.MeshLambertMaterial({ color: pick([0x8a2a3a, 0x2a4a8a, 0x4a6a3a, 0x7a5a8a]) });
    room.mats.push(wood, cloth);
    const g = new THREE.Group();
    const box = (w: number, h: number, d: number, mat: THREE.Material, px: number, py: number, pz: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      g.add(m);
      return m;
    };
    const kind = pick(["table", "bed", "shelf", "chair", "clock", "piano", "chest", "dresser"]);
    let rad = 0.9;
    if (kind === "table") { box(1.6, 0.1, 1, wood, 0, 0.8, 0); for (const [a, b] of [[-0.7, -0.4], [0.7, -0.4], [-0.7, 0.4], [0.7, 0.4]]) box(0.08, 0.8, 0.08, wood, a, 0.4, b); box(0.1, 0.25, 0.1, new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), 0.3, 0.98, 0); }
    if (kind === "bed") { box(1.4, 0.5, 2.2, wood, 0, 0.25, 0); box(1.3, 0.2, 2.0, cloth, 0, 0.6, 0); box(1.4, 1.1, 0.1, wood, 0, 0.55, 1.1); rad = 1.2; }
    if (kind === "shelf") { box(1.6, 2.4, 0.5, wood, 0, 1.2, 0.15); for (let k = 0; k < 4; k++) box(1.4, 0.35, 0.3, new THREE.MeshLambertMaterial({ color: pick([0x8a2a2a, 0x2a5a8a, 0x8a7a2a, 0x3a6a3a]) }), 0, 0.4 + k * 0.55, 0.05); }
    if (kind === "chair") { box(0.9, 0.4, 0.9, cloth, 0, 0.4, 0); box(0.9, 0.9, 0.2, cloth, 0, 0.9, 0.4); for (const s of [-1, 1]) box(0.15, 0.4, 0.9, cloth, s * 0.45, 0.7, 0); rad = 0.7; }
    if (kind === "clock") { box(0.6, 2.2, 0.45, wood, 0, 1.1, 0.2); const face = box(0.4, 0.4, 0.05, new THREE.MeshBasicMaterial({ color: 0xf0e8c8 }), 0, 1.7, -0.05); face.rotation.z = Math.PI / 4; rad = 0.6; }
    if (kind === "piano") { box(1.8, 1.3, 0.7, new THREE.MeshLambertMaterial({ color: 0x1a1a1a }), 0, 0.65, 0.2); box(1.6, 0.06, 0.3, new THREE.MeshBasicMaterial({ color: 0xf0f0f0 }), 0, 0.8, -0.25); rad = 1.1; }
    if (kind === "chest") { box(1.1, 0.6, 0.7, wood, 0, 0.3, 0); box(1.15, 0.08, 0.75, new THREE.MeshLambertMaterial({ color: 0xc8a030 }), 0, 0.6, 0); rad = 0.7; }
    if (kind === "dresser") { box(1.4, 1.1, 0.6, wood, 0, 0.55, 0.1); for (let k = 0; k < 3; k++) box(1.2, 0.25, 0.05, cloth, 0, 0.25 + k * 0.32, -0.2); box(0.6, 0.8, 0.05, new THREE.MeshBasicMaterial({ color: 0x8aa8c8 }), 0, 1.6, 0.3); }
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    this.world.add(g);
    this.furn.push({ x, z, rad, mesh: g, searched: false, shake: 0 });
  }

  // --- Input ---
  private addInput() {
    const c = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      if (e.code === "Escape" && this.state === "play") this.pause();
      if (e.code === "KeyE" && this.state === "play") this.search();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouseLeft = false; });
    c.addEventListener("mousedown", (e) => {
      this.wake();
      if (this.state !== "play") return;
      if (document.pointerLockElement !== c) c.requestPointerLock?.();
      if (e.button === 0) this.mouseLeft = true;
    });
    window.addEventListener("mouseup", (e) => { if (e.button === 0) this.mouseLeft = false; });
    window.addEventListener("mousemove", (e) => {
      if (this.state !== "play" || document.pointerLockElement !== c) return;
      this.yaw -= e.movementX * 0.0025;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0025, -1.2, 1.2);
    });
    document.addEventListener("pointerlockchange", () => { if (document.pointerLockElement !== c && this.state === "play") this.pause(); });
  }

  // --- Moving around ---
  private solid(x: number, z: number): boolean {
    const [c, r] = this.cellOf(x, z);
    const ch = this.cell(c, r);
    if (ch === "#") return true;
    if (ch === "+") {
      const d = this.doors.find((o) => o.c === c && o.r === r);
      if (!d?.open) return true;
      // The sides of a doorway.
      const p = this.worldOf(c, r);
      const across = this.cell(c - 1, r) !== "#";
      return across ? Math.abs(z - p.z) > CELL / 2 - 0.6 : Math.abs(x - p.x) > CELL / 2 - 0.6;
    }
    return false;
  }
  private free(x: number, z: number, rad = 0.3): boolean {
    for (const [dx, dz] of [[rad, rad], [rad, -rad], [-rad, rad], [-rad, -rad]]) if (this.solid(x + dx, z + dz)) return false;
    for (const f of this.furn) if (Math.hypot(x - f.x, z - f.z) < f.rad + rad) return false;
    return true;
  }
  private roomAt(x: number, z: number): string {
    const [c, r] = this.cellOf(x, z);
    const ch = this.cell(c, r);
    return ch === "#" || ch === "+" ? "" : ch;
  }
  /** Can you see from a to b without a wall or closed door in the way? */
  private clear(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const d = a.distanceTo(b);
    for (let s = 0.4; s < d - 0.3; s += 0.4) {
      const p = a.clone().lerp(b, s / d);
      if (this.solid(p.x, p.z)) return false;
    }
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
    if (this.state === "menu") { this.yaw += dt * 0.15; }
    this.camera.position.set(this.pos.x, EYE + (this.state === "play" ? Math.sin(this.time * 2) * 0.02 : 0), this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    // Rooms light up after they're cleared.
    for (const room of this.rooms.values()) {
      if (!room.cleared || room.lit >= 1) continue;
      room.lit = Math.min(1, room.lit + dt * 0.8);
      for (const m of room.mats) m.emissive.copy(m.color).multiplyScalar(room.lit * 0.55);
      if (room.lamp) (room.lamp.material as THREE.MeshBasicMaterial).color.setHex(room.lit > 0.5 ? 0xffe8a0 : 0x2a2a2a);
    }
    for (const d of this.doors) {
      if (!d.open || d.t >= 1) continue;
      d.t = Math.min(1, d.t + dt * 1.5);
      d.mesh.position.y = (WALL_H - 0.8) / 2 + d.t * (WALL_H - 0.6);
    }
    for (const b of [...this.bits]) {
      b.life -= dt;
      b.vel.y -= 6 * dt;
      b.m.position.addScaledVector(b.vel, dt);
      if (b.life <= 0) { this.scene.remove(b.m); this.bits.splice(this.bits.indexOf(b), 1); }
    }
    this.toastT -= dt;
    this.ui.toast.style.opacity = this.toastT > 0 ? "1" : "0";
    this.renderer.render(this.scene, this.camera);
  }
  private update(dt: number) {
    const k = this.keys;
    if (k.has("ArrowLeft")) this.yaw += dt * 2.2;
    if (k.has("ArrowRight")) this.yaw -= dt * 2.2;
    if (k.has("ArrowUp")) this.pitch = Math.min(1.2, this.pitch + dt * 1.5);
    if (k.has("ArrowDown")) this.pitch = Math.max(-1.2, this.pitch - dt * 1.5);
    const fwd = (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0);
    const side = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0);
    if (fwd || side) {
      const speed = (k.has("ShiftLeft") || k.has("ShiftRight") ? 6.5 : 4.2) * (this.sucking ? 0.6 : 1);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      let mx = fx * fwd + -fz * side, mz = fz * fwd + fx * side;
      const l = Math.hypot(mx, mz);
      mx = (mx / l) * speed * dt; mz = (mz / l) * speed * dt;
      if (this.free(this.pos.x + mx, this.pos.z)) this.pos.x += mx;
      if (this.free(this.pos.x, this.pos.z + mz)) this.pos.z += mz;
    }
    this.sucking = this.mouseLeft || k.has("Space");
    this.hurtT = Math.max(0, this.hurtT - dt);
    // Entering a room for the first time wakes its ghosts.
    const here = this.roomAt(this.pos.x, this.pos.z);
    if (here && here !== this.curRoom) {
      this.curRoom = here;
      const room = this.rooms.get(here)!;
      if (!room.visited) {
        room.visited = true;
        const list = this.house.ghosts[here] ?? [];
        list.forEach((kind, i) => this.spawnGhost(kind, room, i * 0.5));
        if (list.length) this.toast(list.length === 1 ? "👻 A ghost is in here!" : `👻 ${list.length} ghosts are in here!`);
        if (!list.length) this.clearRoom(room);
      }
    }
    this.updateGhosts(dt);
    // Vac swirl.
    this.vac.position.x = -0.3 + (this.sucking ? Math.sin(this.time * 50) * 0.006 : 0);
    if (this.sucking && Math.random() < 0.6) {
      const p = new THREE.Vector3();
      this.vacNozzle.getWorldPosition(p);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const from = p.clone().addScaledVector(dir, rand(1.5, 3)).add(new THREE.Vector3(rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.4, 0.4)));
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.025, 4, 3), new THREE.MeshBasicMaterial({ color: 0xc8f8ff, transparent: true, opacity: 0.6 }));
      m.position.copy(from);
      this.scene.add(m);
      this.bits.push({ m, vel: p.sub(from).multiplyScalar(3.5).add(new THREE.Vector3(0, 6 * 0.25, 0)), life: 0.28 });
    }
    // Something to search nearby?
    const f = this.nearFurn();
    this.ui.prompt.style.display = f ? "block" : "none";
    this.updateHud();
  }

  // --- Ghosts ---
  private spawnGhost(kind: GhostKind, room: Room, delay: number) {
    const { g, body, eyes } = buildGhost(kind);
    let p = this.pos.clone();
    for (let i = 0; i < 20; i++) {
      const [c, r] = pick(room.cells);
      p = this.worldOf(c, r).add(new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)));
      if (p.distanceTo(this.pos) > 4) break;
    }
    p.y = 1.4;
    g.position.copy(p);
    g.scale.setScalar(0.01);
    this.scene.add(g);
    const info = GHOSTS[kind];
    this.ghosts.push({ kind, room: room.id, g, body, eyes, pos: g.position, hp: info.hp, lightT: 0, stun: 0, vel: new THREE.Vector3(), target: p.clone(), t: 0, hitCd: 1.5, caughtT: -1, spawnT: -delay });
    this.beep(300, 600, 0.4, 0.04, delay);
  }
  private updateGhosts(dt: number) {
    const eye = new THREE.Vector3(this.pos.x, EYE, this.pos.z);
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const nozzle = new THREE.Vector3();
    this.vacNozzle.getWorldPosition(nozzle);
    let barGhost: Ghost | null = null;
    for (const gh of [...this.ghosts]) {
      const info = GHOSTS[gh.kind];
      gh.spawnT += dt;
      if (gh.spawnT < 0) continue;
      const grow = Math.min(1, gh.spawnT * 2);
      // Being sucked into the vac.
      if (gh.caughtT >= 0) {
        gh.caughtT += dt / 0.45;
        gh.pos.lerp(nozzle, Math.min(1, dt * 10));
        gh.g.scale.setScalar(info.size * Math.max(0.01, 1 - gh.caughtT));
        gh.g.rotation.z += dt * 20;
        if (gh.caughtT >= 1) this.caught(gh);
        continue;
      }
      const to = gh.pos.clone().sub(eye);
      const dist = to.length();
      const ang = to.clone().normalize().angleTo(look);
      const seen = dist < 16 && this.clear(eye, gh.pos);
      const inBeam = seen && ang < this.beamAngle() + 0.15 / Math.max(1, dist * 0.3);
      // The flashlight stuns ghosts.
      if (inBeam) gh.lightT += dt * (1 + this.save.light * 0.4); else gh.lightT = Math.max(0, gh.lightT - dt * 0.5);
      if (gh.lightT >= 0.55 && gh.stun <= 0) {
        gh.stun = 2.5;
        this.beep(1200, 1600, 0.12, 0.05);
        if (!this.tipsShown.has("suck")) { this.tipsShown.add("suck"); this.toast("😵 Stunned! Now HOLD CLICK (or Space) to suck it up!", 3.5); }
      }
      if (inBeam && gh.stun > 0) gh.stun = Math.max(gh.stun, 1.2);
      const suckable = gh.stun > 0 && this.sucking && dist < 9 + this.save.vac && ang < 0.55 && seen;
      if (suckable) {
        gh.stun = Math.max(gh.stun, 1);
        gh.hp -= this.vacPower() * dt;
        barGhost = gh;
        // It struggles, but gets pulled in.
        const pull = eye.clone().sub(gh.pos).setY(0).normalize();
        const wig = new THREE.Vector3(-pull.z, 0, pull.x).multiplyScalar(Math.sin(this.time * 9) * 2.5);
        gh.pos.addScaledVector(pull, dt * 1.8).addScaledVector(wig, dt);
        if (gh.hp <= 0) { gh.caughtT = 0; this.jingle([700, 900, 1200]); continue; }
      } else {
        gh.stun = Math.max(0, gh.stun - dt);
        gh.hp = Math.min(info.hp, gh.hp + dt * 0.15);
      }
      gh.hitCd = Math.max(0, gh.hitCd - dt);
      if (gh.stun <= 0) {
        // Float around, and chase you if you're close.
        gh.t -= dt;
        const room = this.rooms.get(gh.room)!;
        const chase = this.curRoom === gh.room && dist < 7 && gh.hitCd <= 0;
        if (chase) gh.target.set(this.pos.x, 1.3, this.pos.z);
        else if (gh.t <= 0 || gh.pos.distanceTo(gh.target) < 0.5) {
          gh.t = rand(1.5, 3.5);
          const [c, r] = pick(room.cells);
          gh.target.copy(this.worldOf(c, r)).add(new THREE.Vector3(rand(-1, 1), rand(1.1, 2), rand(-1, 1)));
        }
        const want = gh.target.clone().sub(gh.pos);
        if (want.length() > 0.05) want.normalize().multiplyScalar(info.speed * (chase ? 1 : 0.7));
        if (gh.kind === "speedy") want.add(new THREE.Vector3(Math.sin(this.time * 7 + gh.hp), 0, Math.cos(this.time * 5)).multiplyScalar(1.5));
        gh.vel.lerp(want, Math.min(1, dt * 2.5));
        const next = gh.pos.clone().addScaledVector(gh.vel, dt);
        if (this.roomAt(next.x, next.z) === gh.room) gh.pos.copy(next); else gh.vel.multiplyScalar(-0.5);
        gh.pos.y = THREE.MathUtils.clamp(gh.pos.y, 0.9, WALL_H - 0.8);
        // Touching you hurts.
        if (dist < 1.1 + info.size * 0.3 && gh.hitCd <= 0) {
          gh.hitCd = 2.5;
          this.hurt(info.dmg);
          const away = gh.pos.clone().sub(eye).setY(0).normalize();
          gh.vel.copy(away.multiplyScalar(6));
          gh.target.copy(gh.pos).addScaledVector(away, 3);
        }
      }
      // Look.
      gh.g.position.y = gh.pos.y + Math.sin(this.time * 3 + gh.hp) * 0.12;
      gh.g.lookAt(eye.x, gh.g.position.y, eye.z);
      if (gh.stun > 0) gh.g.rotation.z = Math.sin(this.time * 30) * 0.15;
      const lit = inBeam || gh.stun > 0;
      const base = gh.kind === "sneaky" ? 0 : 0.22;
      gh.body.opacity = THREE.MathUtils.lerp(gh.body.opacity, lit ? 0.85 : base, Math.min(1, dt * 8));
      gh.body.color.setHex(gh.stun > 0 && Math.floor(this.time * 8) % 2 ? 0xffffff : info.color);
      for (const e of gh.eyes) { e.visible = gh.body.opacity > 0.1; e.scale.y = gh.stun > 0 ? 0.4 : 1.5; }
      gh.g.scale.setScalar(info.size * grow);
    }
    // Capture bar.
    if (barGhost) {
      const info = GHOSTS[barGhost.kind];
      this.ui.bar.style.display = "block";
      this.ui.barName.textContent = `🌀 Sucking up ${info.name}...`;
      this.ui.barFill.style.width = `${(1 - Math.max(0, barGhost.hp) / info.hp) * 100}%`;
    } else this.ui.bar.style.display = "none";
  }
  private caught(gh: Ghost) {
    this.scene.remove(gh.g);
    this.ghosts.splice(this.ghosts.indexOf(gh), 1);
    const coins = GHOSTS[gh.kind].coins;
    this.save.coins += coins;
    this.save.caught++;
    this.houseCoins += coins;
    this.caughtHere++;
    this.store();
    this.toast(`👻 Got it! +🪙 ${coins}`);
    const room = this.rooms.get(gh.room)!;
    if (!this.ghosts.some((g) => g.room === gh.room)) this.clearRoom(room);
  }
  private clearRoom(room: Room) {
    if (room.cleared) return;
    room.cleared = true;
    let opened = 0;
    for (const d of this.doors) if (!d.open && d.rooms.includes(room.id)) { d.open = true; opened++; }
    this.jingle([523, 659, 784, 1047], 0.12);
    if ([...this.rooms.values()].every((r) => r.cleared)) { setTimeout(() => this.houseClear(), 1200); return; }
    this.toast(opened ? `💡 Room clear! The lights are back on and ${opened === 1 ? "a door opened" : `${opened} doors opened`}!` : "💡 Room clear! The lights are back on!", 3);
  }
  private hurt(n: number) {
    if (this.hurtT > 0) return;
    this.hp -= n;
    this.hurtT = 1.2;
    this.beep(400, 150, 0.4, 0.07);
    this.beep(600, 300, 0.3, 0.04, 0.1);
    this.ui.red.style.transition = "none";
    this.ui.red.style.opacity = "0.5";
    requestAnimationFrame(() => { this.ui.red.style.transition = "opacity 0.6s"; this.ui.red.style.opacity = "0"; });
    this.toast("😱 BOO! A ghost got you!");
    if (this.hp <= 0) this.lose();
  }

  // --- Searching furniture ---
  private nearFurn(): Furn | null {
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize();
    for (const f of this.furn) {
      if (f.searched) continue;
      const to = new THREE.Vector3(f.x - this.pos.x, 0, f.z - this.pos.z);
      if (to.length() < f.rad + 1.3 && to.normalize().dot(look) > 0.5) return f;
    }
    return null;
  }
  private search() {
    const f = this.nearFurn();
    if (!f) return;
    f.searched = true;
    const shake = (n: number) => { f.mesh.rotation.z = n % 2 ? 0.05 : -0.05; if (n > 0) setTimeout(() => shake(n - 1), 60); else f.mesh.rotation.z = 0; };
    shake(6);
    const roll = Math.random();
    if (roll < 0.2 && this.hp < this.maxHp()) { this.hp++; this.toast("❤️ You found a heart!"); this.jingle([600, 900]); }
    else if (roll < 0.75) {
      const n = Math.floor(rand(3, 9));
      this.save.coins += n; this.houseCoins += n; this.store();
      this.toast(`🪙 You found ${n} coins!`);
      this.jingle([900, 1300]);
      const at = new THREE.Vector3(f.x, 1.2, f.z);
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10), new THREE.MeshBasicMaterial({ color: 0xffd23a }));
        m.position.copy(at);
        this.scene.add(m);
        this.bits.push({ m, vel: new THREE.Vector3(rand(-1.5, 1.5), rand(2, 4), rand(-1.5, 1.5)), life: 0.7 });
      }
    } else if (roll < 0.85 && this.ghosts.length < 12 && this.rooms.get(this.curRoom)) {
      this.toast("👻 BOO! A ghost was hiding in there!");
      this.spawnGhost("wisp", this.rooms.get(this.curRoom)!, 0);
      this.house.ghosts[this.curRoom] = [...(this.house.ghosts[this.curRoom] ?? [])];
      this.totalHere++;
      this.rooms.get(this.curRoom)!.cleared = false;
    } else this.toast("Nothing in here... just dust 🕸️");
  }

  // --- Starting and ending ---
  private startHouse(i: number) {
    this.wake();
    // Fresh copy so hidden ghosts from last time don't stick around.
    HOUSES[i].ghosts = JSON.parse(JSON.stringify(ORIGINAL_GHOSTS[i]));
    this.loadHouse(i);
    this.hp = this.maxHp();
    this.hurtT = 0;
    this.houseCoins = 0;
    this.curRoom = "";
    this.sucking = this.mouseLeft = false;
    this.state = "play";
    this.ui.menu.style.display = "none";
    this.ui.hud.style.display = "block";
    this.ui.help.style.opacity = "1";
    setTimeout(() => (this.ui.help.style.opacity = "0"), 9000);
    this.toast(`${HOUSES[i].emoji} ${HOUSES[i].name}`, 2.5);
    if (!this.tipsShown.has("light")) { this.tipsShown.add("light"); setTimeout(() => this.toast("🔦 Point your flashlight at a ghost to stun it!", 3.5), 3000); }
    this.renderer.domElement.requestPointerLock?.();
  }
  private houseClear() {
    if (this.state !== "play") return;
    this.state = "done";
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(HOUSES.length - 1, this.houseIdx + 1));
    this.store();
    document.exitPointerLock?.();
    this.jingle([523, 659, 784, 1047, 1319], 0.12);
    const last = this.houseIdx === HOUSES.length - 1;
    const btns: [string, string, () => void, boolean?][] = [];
    if (!last) btns.push([`▶ Next: ${HOUSES[this.houseIdx + 1].emoji} ${HOUSES[this.houseIdx + 1].name}`, "#2a8a4a", () => this.startHouse(this.houseIdx + 1)]);
    btns.push(["🛒 Upgrades", "#a87a1a", () => this.showShop()], ["🏠 Menu", "#3a4a6a", () => this.showTitle()]);
    this.menu(last
      ? `<div style="font-size:52px">🏆 YOU BUSTED EVERY GHOST! 🏆</div><div style="font-size:22px">All 3 houses are ghost-free! 🪙 +${this.houseCoins} coins</div>`
      : `<div style="font-size:52px">✨ House cleared! ✨</div><div style="font-size:22px">${this.house.emoji} ${this.house.name} · 👻 ${this.caughtHere} ghosts · 🪙 +${this.houseCoins} coins</div>`, btns);
  }
  private lose() {
    this.state = "done";
    document.exitPointerLock?.();
    this.store();
    this.menu(`<div style="font-size:52px">😱 The ghosts scared you away!</div><div style="font-size:22px">You keep your 🪙 ${this.houseCoins} coins. Buy upgrades and try again!</div>`, [
      ["🔁 Try again", "#2a8a4a", () => this.startHouse(this.houseIdx)],
      ["🛒 Upgrades", "#a87a1a", () => this.showShop()],
      ["🏠 Menu", "#3a4a6a", () => this.showTitle()],
    ]);
  }
  private pause() {
    this.state = "paused";
    this.keys.clear();
    this.sucking = this.mouseLeft = false;
    this.menu(`<div style="font-size:52px">⏸ Paused</div>`, [
      ["▶ Keep playing", "#2a8a4a", () => { this.ui.menu.style.display = "none"; this.state = "play"; this.last = performance.now(); this.renderer.domElement.requestPointerLock?.(); }],
      ["🏠 Quit to menu", "#3a4a6a", () => this.showTitle()],
    ]);
  }

  // --- Screens ---
  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', sans-serif", color: "#fff", ...style });
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }
  private buildUi() {
    this.ui.red = this.div({ position: "fixed", inset: "0", background: "radial-gradient(transparent 40%, #a0f)", opacity: "0", pointerEvents: "none", zIndex: "2" });
    const hud = (this.ui.hud = this.div({ position: "fixed", inset: "0", pointerEvents: "none", display: "none", zIndex: "3", textShadow: "0 2px 4px #000" }));
    this.ui.hearts = this.div({ position: "absolute", left: "16px", top: "12px", fontSize: "30px" }, hud);
    this.ui.count = this.div({ position: "absolute", left: "16px", top: "54px", fontSize: "22px", fontWeight: "900" }, hud);
    this.ui.coins = this.div({ position: "absolute", right: "16px", top: "12px", fontSize: "28px", fontWeight: "900" }, hud);
    this.div({ position: "absolute", left: "50%", top: "50%", width: "8px", height: "8px", margin: "-4px", borderRadius: "50%", border: "2px solid rgba(255,255,255,0.7)" }, hud);
    this.ui.toast = this.div({ position: "absolute", left: "50%", top: "18%", transform: "translateX(-50%)", fontSize: "min(5vw,30px)", fontWeight: "900", textAlign: "center", opacity: "0", transition: "opacity 0.4s", maxWidth: "90vw" }, hud);
    this.ui.bar = this.div({ position: "absolute", left: "50%", top: "62%", transform: "translateX(-50%)", width: "min(70vw,420px)", display: "none", textAlign: "center", fontWeight: "900", fontSize: "18px" }, hud);
    this.ui.barName = this.div({}, this.ui.bar);
    const bar = this.div({ height: "16px", background: "rgba(0,0,0,0.6)", border: "2px solid #fff", borderRadius: "8px", overflow: "hidden", marginTop: "4px" }, this.ui.bar);
    this.ui.barFill = this.div({ height: "100%", width: "0%", background: "linear-gradient(90deg,#5ae8ff,#5aff8a)" }, bar);
    this.ui.prompt = this.div({ position: "absolute", left: "50%", top: "56%", transform: "translateX(-50%)", fontSize: "20px", fontWeight: "900", display: "none" }, hud, "Press E to search 🔍");
    this.ui.help = this.div({ position: "absolute", left: "50%", bottom: "16px", transform: "translateX(-50%)", fontSize: "17px", textAlign: "center", background: "rgba(0,0,0,0.55)", padding: "8px 16px", borderRadius: "12px", transition: "opacity 2s", lineHeight: "1.5" }, hud,
      "WASD walk · Shift run · Mouse (or arrow keys) look<br>🔦 Point your light at ghosts to stun them · HOLD CLICK or Space to suck them up · E search furniture · Esc pause");
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px", background: "rgba(10,5,25,0.7)", zIndex: "5", textAlign: "center" });
  }
  private updateHud() {
    const max = this.maxHp();
    this.ui.hearts.textContent = "❤️".repeat(Math.max(0, this.hp)) + "🖤".repeat(Math.max(0, max - this.hp));
    this.ui.count.textContent = `👻 ${this.caughtHere} / ${this.totalHere} ghosts`;
    this.ui.coins.textContent = `🪙 ${this.save.coins}`;
  }
  private toast(text: string, secs = 2.2) { this.ui.toast.textContent = text; this.toastT = secs; }
  private button(parent: HTMLElement, label: string, color: string, fn: () => void, off = false) {
    const b = document.createElement("button");
    b.innerHTML = label;
    b.disabled = off;
    Object.assign(b.style, { fontFamily: "inherit", fontSize: "22px", fontWeight: "900", color: "#fff", background: off ? "#444" : color, border: "3px solid #c8b8ff", borderRadius: "14px", padding: "10px 22px", cursor: off ? "default" : "pointer", minWidth: "320px", opacity: off ? "0.6" : "1", textShadow: "0 1px 3px #000" });
    b.onclick = () => { this.wake(); fn(); };
    parent.appendChild(b);
  }
  private menu(html: string, buttons: [string, string, () => void, boolean?][]) {
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.ui.hud.style.display = "none";
    this.div({ fontWeight: "900", textShadow: "0 4px 12px #000" }, m, html);
    for (const [label, color, fn, off] of buttons) this.button(m, label, color, fn, off);
  }
  private showTitle() {
    this.state = "menu";
    document.exitPointerLock?.();
    this.loadHouse(0);
    this.pos.copy(this.rooms.get("a")!.center);
    const s = this.save;
    this.menu(`<div style="font-size:min(12vw,76px)">👻 Ghost Hunt</div><div style="font-size:20px;font-weight:600">Bust the ghosts out of 3 spooky houses!<br>🪙 ${s.coins} coins · 👻 ${s.caught} ghosts caught in all</div>`, [
      ...HOUSES.map((h, i): [string, string, () => void, boolean] => [i <= s.unlocked ? `${h.emoji} ${i + 1}. ${h.name}` : `🔒 ${i + 1}. ${h.name}`, "#5a2a8a", () => this.startHouse(i), i > s.unlocked]),
      ["🛒 Upgrades", "#a87a1a", () => this.showShop()],
      ["⬅ All games", "#3a4a6a", () => { location.search = ""; }],
    ]);
  }
  private showShop() {
    const s = this.save;
    const items = UPGRADES.map((u): [string, string, () => void, boolean] => {
      const lvl = s[u.id];
      if (lvl >= u.max) return [`${u.emoji} ${u.name} · MAX ✅`, "#2a6a3a", () => {}, true];
      const cost = u.cost(lvl);
      return [`${u.emoji} ${u.name} (${lvl}/${u.max}) · 🪙 ${cost}<br><span style="font-size:15px;font-weight:600">${u.what}</span>`, "#a87a1a", () => {
        if (s.coins < cost) return;
        s.coins -= cost; s[u.id]++; this.store(); this.jingle([900, 1300]); this.showShop();
      }, s.coins < cost];
    });
    this.menu(`<div style="font-size:48px">🛒 Upgrades</div><div style="font-size:24px">🪙 ${s.coins} coins</div>`, [...items, ["⬅ Back", "#3a4a6a", () => this.showTitle()]]);
  }
  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
const ORIGINAL_GHOSTS = HOUSES.map((h) => JSON.parse(JSON.stringify(h.ghosts)) as Record<string, GhostKind[]>);
