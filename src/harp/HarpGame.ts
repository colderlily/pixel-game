// Song of the Sky Harp: an original adventure. Arlo explores a village, a big field and six
// dungeons, learns harp songs, fights with sword and shield, and finds new gear in every dungeon.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";

const SAVE_KEY = "sky-harp-save";
const CELL = 3;
const WORLD_R = 118;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// --- Songs: press H (or F), then play the notes with keys 1-5 ---
type SongId = "opening" | "sun" | "healing" | "wind" | "swift" | "fortune" | "home" | "thunder";
const SONGS: Record<SongId, { name: string; notes: number[]; emoji: string; what: string }> = {
  opening: { name: "Song of Opening", notes: [3, 1, 3, 5, 4, 5], emoji: "🚪", what: "Opens magic doors" },
  sun: { name: "Song of Sun", notes: [5, 3, 5, 1, 2, 1], emoji: "🌗", what: "Swaps day and night" },
  healing: { name: "Song of Healing", notes: [2, 4, 2, 1, 3, 1], emoji: "💖", what: "Heals 2 hearts" },
  wind: { name: "Song of Wind", notes: [4, 1, 4, 1, 5, 3], emoji: "🌪️", what: "Opens the Sky Tower" },
  swift: { name: "Song of Swiftness", notes: [3, 4, 5, 3, 4, 5], emoji: "💨", what: "Run super fast for 20 seconds" },
  fortune: { name: "Song of Fortune", notes: [2, 3, 2, 5, 4, 1], emoji: "🪙", what: "Makes coins rain down" },
  home: { name: "Song of Home", notes: [5, 4, 3, 2, 1, 3], emoji: "🏘️", what: "Takes you back to the village" },
  thunder: { name: "Song of Thunder", notes: [1, 5, 1, 5, 3, 2], emoji: "⚡", what: "Zaps all monsters near you" },
};
const NOTE_HZ = [0, 523, 587, 659, 784, 880];
const NOTE_COLOR = ["", "#ff6a6a", "#ffb84a", "#ffe84a", "#6ad86a", "#6ab8ff"];
const SONG_LEN = 6;
const notesText = (id: SongId) => SONGS[id].notes.join(" ");

// --- Dungeons ---
// '#' wall, '.' floor, '@' start, 'E' exit, '~' hazard (lava, water, pits), 'K' key chest, 'I' item chest,
// 'B' boss key chest, 'L' locked door, 'D' boss door, 'C' cracked wall (bombs), '1'-'3' crystal switch
// (sword or arrow), '4'-'6' eye switch (arrows only), 'a'-'f' gates, 'W' boss, 's' slime, 'z' skeleton, 'v' bat.
type BossKind = "plant" | "golem" | "wolf" | "hawk" | "knight" | "sorcerer";
type ItemId = "bow" | "bombs" | "quiver" | "silver" | "mirror" | "light";
interface DungeonDef { name: string; emoji: string; item: ItemId; boss: BossKind; bossName: string; links: Record<string, string>; wall: number; floor: number; hazard: number; dark: number; map: string[] }
const TOP = ["#########################", "##########.....##########", "##########..W..##########", "##########.....##########", "##########.....##########", "############D############"];
const BOTTOM = "#########################";
const DUNGEONS: DungeonDef[] = [
  {
    name: "Mossroot Temple", emoji: "🌿", item: "bow", boss: "plant", bossName: "🌺 Thornmaw", links: { "1": "a", "4": "d" }, wall: 0x5a7a5a, floor: 0x4a5a3a, hazard: 0x2a5a2a, dark: 0.6,
    map: [
      "#######################",
      "#########.....#########",
      "#########..W..#########",
      "#########.....#########",
      "#########.....#########",
      "###########D###########",
      "#.....#.....4.....#...#",
      "#..K..a...........L.I.#",
      "#..z..#...........#.s.#",
      "#.....#.....1.....#...#",
      "#######...........#####",
      "#######...s...s...#...#",
      "#######...........d.B.#",
      "#######.....@.....#.z.#",
      "#######.....E.....#...#",
      "#######################",
    ],
  },
  {
    name: "Ember Depths", emoji: "🔥", item: "bombs", boss: "golem", bossName: "🌋 Magma Golem", links: { "2": "e", "5": "b" }, wall: 0x6a4a4a, floor: 0x3a2a2a, hazard: 0xff5a1a, dark: 0.6,
    map: [...TOP,
      "#.....#...........#.....#",
      "#..2..C...........e..B..#",
      "#..v..#...~~~~~...#..z..#",
      "#.....#...~.5.~...#.....#",
      "#######...~~~~~...#######",
      "#.....L...........b.....#",
      "#..I..#...v...v...#..K..#",
      "#..z..#.....@.....#..v..#",
      "#.....#.....E.....#.....#",
      BOTTOM],
  },
  {
    name: "Frostfang Cavern", emoji: "❄️", item: "quiver", boss: "wolf", bossName: "🐺 Frostfang", links: { "4": "d", "1": "b" }, wall: 0x9ab8d8, floor: 0xc8d8e8, hazard: 0x3a8ad8, dark: 0.35,
    map: [...TOP,
      "#.....#...........#.....#",
      "#..1..d...........L..I..#",
      "#..v..#...~~~~~...#..z..#",
      "#.....#...~.4.~...#.....#",
      "#######...~~~~~...#######",
      "#.....C...........b.....#",
      "#..K..#...s...z...#..B..#",
      "#..z..#.....@.....#..v..#",
      "#.....#.....E.....#.....#",
      BOTTOM],
  },
  {
    name: "Sky Tower", emoji: "🌪️", item: "silver", boss: "hawk", bossName: "🦅 Gale Hawk", links: { "1": "a", "5": "c" }, wall: 0xc8c8d8, floor: 0x8a8aa8, hazard: 0x0a1a3a, dark: 0.3,
    map: [...TOP,
      "#.....#...........#.....#",
      "#..1..............a..K..#",
      "#..z..#...~~~~~...#..v..#",
      "#.....#...~...~...#.....#",
      "#######...~~~~~...#######",
      "#.....c...........L.....#",
      "#..B..#...v...v...#..I..#",
      "#..z..#.....@.....#.5.z.#",
      "#.....#.....E.....#.....#",
      BOTTOM],
  },
  {
    name: "Shadow Crypt", emoji: "💀", item: "mirror", boss: "knight", bossName: "⚔️ Phantom Knight", links: { "1": "b" }, wall: 0x3a3a4a, floor: 0x2a2a34, hazard: 0x6a2a9a, dark: 0.75,
    map: [...TOP,
      "#.....#...........#.....#",
      "#..I..L...........b..B..#",
      "#..1..#...~~~~~...#..z..#",
      "#.....#...~...~...#.....#",
      "#######...~~~~~...#######",
      "#.....C.................#",
      "#..K..#...z...z...#..z..#",
      "#..v..#.....@.....#..z..#",
      "#.....#.....E.....#.....#",
      BOTTOM],
  },
  {
    name: "Sky Castle", emoji: "🏯", item: "light", boss: "sorcerer", bossName: "🧙 Void Sorcerer", links: { "1": "a", "4": "d" }, wall: 0xe8d8b0, floor: 0xc8b890, hazard: 0x9ad0ff, dark: 0.2,
    map: [...TOP,
      "#.....#...........#.....#",
      "#..K..a...........L..I..#",
      "#..z..#...~~~~~...#..z..#",
      "#.....#...~.4.~...#.....#",
      "#######...~~~~~...#######",
      "#.....d.................#",
      "#..B..#...v...z...#..1..#",
      "#..z..#.....@.....#..v..#",
      "#.....#.....E.....#.....#",
      BOTTOM],
  },
];
const ITEMS: Record<ItemId, string[]> = {
  bow: ["🏹 You got the BOW! Press R to shoot.", "It aims at enemies and switches in front of you by itself. Try it on the big eye!"],
  bombs: ["💣 You got BOMBS! Press B to drop one, then run!", "Bombs break cracked walls and cracked boulders. Some tough monsters don't like them either..."],
  quiver: ["🎯 You got the BIG QUIVER! You can carry 50 arrows now."],
  silver: ["🗡️ You got the SILVER SWORD! Your sword hits twice as hard now."],
  mirror: ["🪞 You got the MIRROR SHIELD! Block fireballs with it (right click or Shift) and they bounce back!"],
  light: ["✨ You got LIGHT ARROWS! Your arrows glow and hit super hard now."],
};

// --- The overworld ---
const VILLAGE = new THREE.Vector3(0, 0, 70);
const TEMPLE_DOOR = new THREE.Vector3(-81, 0, 0);
const TABLET = new THREE.Vector3(0, 0, -40);
const MOUNTAIN = new THREE.Vector3(106, 0, -10);
const CAVE = new THREE.Vector3(78, 0, -10);
const SHOP = new THREE.Vector3(0, 0, 88);
const ICE_PEAK = new THREE.Vector3(25, 0, -113);
const ICE_DOOR = new THREE.Vector3(25, 0, -93);
const TOWER = new THREE.Vector3(-72, 0, 70);
const TOWER_DOOR = new THREE.Vector3(-64.6, 0, 70);
const CRYPT = new THREE.Vector3(76, 0, 78);
const CRYPT_DOOR = new THREE.Vector3(70.6, 0, 78);
const STAIRS = new THREE.Vector3(0, 0, 0);
// Where you come back out of each dungeon.
const EXITS = [TEMPLE_DOOR.clone().add(new THREE.Vector3(4, 0, 0)), CAVE.clone().add(new THREE.Vector3(-4, 0, 0)), ICE_DOOR.clone().add(new THREE.Vector3(0, 0, 4)), TOWER_DOOR.clone().add(new THREE.Vector3(3, 0, 0)), CRYPT_DOOR.clone().add(new THREE.Vector3(-3, 0, 0)), STAIRS.clone().add(new THREE.Vector3(0, 0, 5))];

interface Save {
  started: boolean; songs: SongId[]; items: ItemId[]; maxHp: number; coins: number; arrows: number; bombs: number; done: boolean[];
  templeOpen: boolean; gateOpen: boolean; boulderOpen: boolean; towerOpen: boolean; cryptOpen: boolean; night: boolean; heartBought: boolean;
}
function loadSave(): Save {
  const base: Save = { started: false, songs: [], items: [], maxHp: 6, coins: 0, arrows: 0, bombs: 0, done: [false, false, false, false, false, false], templeOpen: false, gateOpen: false, boulderOpen: false, towerOpen: false, cryptOpen: false, night: false, heartBought: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(SAVE_KEY) ?? "{}") }; } catch { return base; }
}

function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// --- Models ---
interface HeroRig { root: THREE.Group; body: THREE.Group; legs: THREE.Mesh[]; armR: THREE.Group; armL: THREE.Group; harp: THREE.Group; bow: THREE.Mesh; blade: THREE.Mesh; shield: THREE.Mesh; swoosh: THREE.Mesh }
function buildArlo(): HeroRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = toon(0xd8a880), tunic = toon(0x2a6ad8), belt = toon(0x6a4a2a), hair = toon(0x2a1a1a), pants = toon(0xe8e0d0);
  put(new THREE.BoxGeometry(0.62, 0.7, 0.4), tunic, 0, 1.15, 0, body);
  put(new THREE.BoxGeometry(0.66, 0.12, 0.44), belt, 0, 0.86, 0, body);
  put(new THREE.BoxGeometry(0.66, 0.22, 0.44), tunic, 0, 0.72, 0, body);
  put(new THREE.BoxGeometry(0.5, 0.5, 0.48), skin, 0, 1.78, 0, body);
  put(new THREE.BoxGeometry(0.54, 0.2, 0.52), hair, 0, 2.06, -0.02, body);
  put(new THREE.BoxGeometry(0.54, 0.3, 0.12), hair, 0, 1.9, -0.22, body);
  put(new THREE.BoxGeometry(0.2, 0.12, 0.06), hair, -0.12, 1.98, 0.24, body);
  for (const x of [-0.12, 0.12]) put(new THREE.BoxGeometry(0.08, 0.1, 0.02), glow(0x1a2a4a), x, 1.8, 0.25, body);
  put(new THREE.BoxGeometry(0.56, 0.14, 0.46), toon(0xff8a2a), 0, 1.5, 0, body);
  put(new THREE.BoxGeometry(0.16, 0.5, 0.06), toon(0xff8a2a), 0.15, 1.25, -0.25, body).rotation.x = 0.3;
  const legs = [-0.15, 0.15].map((x) => {
    const l = put(new THREE.BoxGeometry(0.22, 0.62, 0.26), pants, x, 0, 0, body);
    l.geometry.translate(0, -0.31, 0);
    l.position.y = 0.62;
    put(new THREE.BoxGeometry(0.24, 0.16, 0.32), belt, 0, -0.55, 0.03, l);
    return l;
  });
  const arm = (x: number) => {
    const a = new THREE.Group();
    a.position.set(x, 1.45, 0);
    put(new THREE.BoxGeometry(0.17, 0.6, 0.2), tunic, 0, -0.28, 0, a);
    put(new THREE.BoxGeometry(0.15, 0.12, 0.17), skin, 0, -0.62, 0, a);
    body.add(a);
    return a;
  };
  const armR = arm(0.42), armL = arm(-0.42);
  armR.rotation.order = "YXZ";
  const steel = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, metalness: 0.8, roughness: 0.25, emissive: 0x101820 });
  put(new THREE.BoxGeometry(0.3, 0.06, 0.08), toon(0xe8b830), 0, -0.72, 0, armR);
  const blade = put(new THREE.BoxGeometry(0.08, 1.0, 0.03), steel, 0, -1.25, 0, armR);
  const shield = put(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 14), toon(0x8a5a2a), -0.1, -0.45, 0.05, armL);
  shield.rotation.z = Math.PI / 2;
  put(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), toon(0xe8b830), -0.14, -0.45, 0.05, armL).rotation.z = Math.PI / 2;
  // The Sky Harp: a little golden harp held in front.
  const harp = new THREE.Group();
  const gold = toon(0xe8c040, { emissive: 0x3a2a00 });
  const arc = put(new THREE.TorusGeometry(0.28, 0.035, 6, 16, Math.PI * 1.2), gold, 0, 0.1, 0, harp);
  arc.rotation.z = -0.3;
  put(new THREE.BoxGeometry(0.05, 0.5, 0.05), gold, -0.22, -0.05, 0, harp).rotation.z = 0.25;
  put(new THREE.BoxGeometry(0.42, 0.05, 0.06), gold, 0.02, -0.28, 0, harp);
  for (let k = 0; k < 5; k++) put(new THREE.BoxGeometry(0.008, 0.38 - k * 0.04, 0.008), glow(0xfff8d0), -0.14 + k * 0.07, -0.08 + k * 0.02, 0, harp);
  harp.position.set(0, 1.25, 0.42);
  harp.visible = false;
  body.add(harp);
  const bow = put(new THREE.TorusGeometry(0.45, 0.03, 6, 14, Math.PI), toon(0x8a5a2a), -0.1, -0.6, 0.1, armL);
  bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
  bow.visible = false;
  const swoosh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.9, 24, 1, -0.2, Math.PI * 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  swoosh.position.y = 1.3;
  swoosh.rotation.y = Math.PI;
  body.add(swoosh);
  return { root, body, legs, armR, armL, harp, bow, blade, shield, swoosh };
}
function buildPerson(robe: number, beard: boolean, hat: number | null, hairColor = 0x5a3a2a): THREE.Group {
  const g = new THREE.Group();
  put(new THREE.CylinderGeometry(0.35, 0.5, 1.3, 10), toon(robe), 0, 0.65, 0, g);
  put(new THREE.BoxGeometry(0.48, 0.48, 0.46), toon(0xf0c8a0), 0, 1.55, 0, g);
  put(new THREE.BoxGeometry(0.52, 0.16, 0.5), toon(hairColor), 0, 1.84, -0.02, g);
  for (const x of [-0.11, 0.11]) put(new THREE.BoxGeometry(0.07, 0.07, 0.02), glow(0x1a1a2a), x, 1.6, 0.24, g);
  if (beard) put(new THREE.ConeGeometry(0.22, 0.6, 8), toon(0xf0f0f0), 0, 1.2, 0.2, g).rotation.x = Math.PI;
  if (hat !== null) put(new THREE.ConeGeometry(0.35, 0.6, 10), toon(hat), 0, 2.15, 0, g);
  return g;
}

type EKind = "slime" | "skeleton" | "bat" | BossKind;
const BOSSES: EKind[] = ["plant", "golem", "wolf", "hawk", "knight", "sorcerer"];
interface Enemy {
  kind: EKind; g: THREE.Group; pos: THREE.Vector3; hp: number; max: number; yaw: number; state: string; t: number;
  kb: THREE.Vector3; hurtT: number; y: number; parts: Record<string, THREE.Object3D>; stunT: number; shootT: number; dir: THREE.Vector3; summoned: boolean; stunHits: number;
}
interface Shot { m: THREE.Mesh; vel: THREE.Vector3; life: number; mine: boolean; kind: "arrow" | "seed" | "fire" | "big" }
interface Bomb { m: THREE.Mesh; t: number }
interface Pickup { m: THREE.Mesh; kind: "coin" | "heart" | "arrows" | "bombs" | "container"; vel: THREE.Vector3; t: number }
interface Chest { kind: "K" | "I" | "B"; lid: THREE.Group; open: boolean; pos: THREE.Vector3 }
interface Switch { ch: string; pos: THREE.Vector3; eye: boolean; on: boolean; mesh: THREE.Mesh }
interface Blocker { c: number; r: number; ch: string; mesh: THREE.Object3D; open: boolean }
interface Bush { pos: THREE.Vector3; m: THREE.Object3D; cut: boolean; t: number }
interface Npc { pos: THREE.Vector3; g: THREE.Group; name: string; talk: () => void }

export class HarpGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x4a6a4a, 1.5);
  private sun = new THREE.DirectionalLight(0xfff0d8, 1.8);
  private save = loadSave();
  private state: "title" | "play" | "talk" | "harp" | "menu" | "fade" = "title";
  private area: "world" | number = "world";
  private areaGroup = new THREE.Group();
  private hero = buildArlo();
  private pos = new THREE.Vector3();
  private yaw = Math.PI;
  private camYaw = 0;
  private hp = 6;
  private hurtT = 0;
  private kb = new THREE.Vector3();
  private swingT = -1;
  private swingHit = false;
  private rollT = -1;
  private rollDir = new THREE.Vector2();
  private blocking = false;
  private lock: Enemy | null = null;
  private lockMark!: THREE.Mesh;
  private time = 0;
  private last = performance.now();
  private nightT = 0;
  private keys = new Set<string>();
  private mouse = { left: false, right: false };
  private audio: AudioContext | null = null;
  // Things in the current area.
  private enemies: Enemy[] = [];
  private shots: Shot[] = [];
  private bombsOut: Bomb[] = [];
  private pickups: Pickup[] = [];
  private bits: { m: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];
  private bushes: Bush[] = [];
  private npcs: Npc[] = [];
  private boxes: { x0: number; x1: number; z0: number; z1: number }[] = [];
  private circles: { x: number; z: number; r: number }[] = [];
  // Dungeon things.
  private grid: string[] = [];
  private chests: Chest[] = [];
  private switches: Switch[] = [];
  private blockers: Blocker[] = [];
  private smallKeys = 0;
  private bossKey = false;
  private portal: THREE.Group | null = null;
  private boss: Enemy | null = null;
  // World things.
  private doors: Record<string, THREE.Object3D> = {};
  private caveEye!: THREE.Mesh;
  private stairs: THREE.Group | null = null;
  private healCd = 0;
  private songCd: Partial<Record<SongId, number>> = {};
  private swiftT = 0;
  private arrowT = 0;
  private notes: number[] = [];
  private teaching: SongId | null = null;
  private songBusy = false;
  private spawnT = 0;
  private dialogLines: string[] = [];
  private dialogDone: (() => void) | null = null;
  private ui = {} as {
    hud: HTMLDivElement; hearts: HTMLDivElement; stuff: HTMLDivElement; goal: HTMLDivElement; toast: HTMLDivElement; red: HTMLDivElement;
    dialog: HTMLDivElement; harp: HTMLDivElement; menu: HTMLDivElement; fade: HTMLDivElement; help: HTMLDivElement; prompt: HTMLDivElement; bossBar: HTMLDivElement; bossName: HTMLDivElement; bossFill: HTMLDivElement;
  };
  private toastT = 0;
  private lastToast = "";

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(1);
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.add(this.hemi);
    this.sun.position.set(50, 100, 40);
    this.scene.add(this.sun);
    this.scene.add(this.areaGroup);
    this.scene.add(this.hero.root);
    this.lockMark = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 3).rotateX(Math.PI), glow(0xff3a5a));
    this.lockMark.visible = false;
    this.scene.add(this.lockMark);
    this.nightT = this.save.night ? 1 : 0;
    this.buildUi();
    this.addInput();
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.loadWorld(VILLAGE.clone().add(new THREE.Vector3(0, 0, 4)));
    this.hp = this.save.maxHp;
    this.updateGear();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- Saving and gear ---
  private store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* blocked */ } }
  private has(i: ItemId) { return this.save.items.includes(i); }
  private shards() { return this.save.done.filter(Boolean).length; }
  private maxArrows() { return this.has("quiver") ? 50 : 30; }
  private swordDmg() { return this.has("silver") ? 4 : 2; }
  private updateGear() {
    const blade = this.hero.blade.material as THREE.MeshStandardMaterial;
    blade.color.setHex(this.has("silver") ? 0xf8fbff : 0xc8d0dc);
    blade.emissive.setHex(this.has("silver") ? 0x3a4a6a : 0x101820);
    this.hero.shield.material = toon(this.has("mirror") ? 0xd8f0ff : 0x8a5a2a, this.has("mirror") ? { emissive: 0x2a3a4a } : {});
  }

  // --- Sound: soft ---
  private wake() {
    if (!this.audio) { try { this.audio = new AudioContext(); } catch { return; } }
    if (this.audio.state === "suspended") void this.audio.resume();
  }
  private beep(f: number, to: number, dur: number, vol = 0.06, delay = 0, type: OscillatorType = "sine") {
    const a = this.audio;
    if (!a || a.state !== "running") return;
    const t0 = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur);
  }
  /** A harp string pluck. */
  private pluck(f: number, delay = 0, vol = 0.07) { this.beep(f, f, 1.1, vol, delay, "triangle"); this.beep(f * 2, f * 2, 0.5, vol * 0.3, delay); }
  private jingle(notes: number[], gap = 0.12, vol = 0.05) { notes.forEach((n, i) => this.pluck(n, i * gap, vol)); }
  private fanfare() { this.jingle([523, 659, 784, 1047, 784, 1047], 0.13); }

  // --- Input ---
  private addInput() {
    window.addEventListener("keydown", (e) => {
      if (e.repeat && !e.code.startsWith("Key")) return;
      this.keys.add(e.code);
      if (e.code === "Space" || e.code === "Tab" || e.code.startsWith("Arrow")) e.preventDefault();
      if (this.state === "talk" && (e.code === "KeyE" || e.code === "Enter" || e.code === "Space")) { this.nextLine(); return; }
      if (this.state === "harp") {
        const n = Number(e.key);
        if (n >= 1 && n <= 5) this.playNote(n);
        if ((e.code === "KeyH" || e.code === "KeyF" || e.code === "Escape") && !this.songBusy) {
          if (this.teaching) this.toastOnce("🎓 Finish playing the song to learn it!");
          else this.closeHarp();
        }
        return;
      }
      if (this.state !== "play") return;
      if (e.code === "KeyJ") this.swing();
      if (e.code === "Space") this.roll();
      if (e.code === "KeyR") this.shoot();
      if (e.code === "KeyB") this.placeBomb();
      if (e.code === "KeyH" || e.code === "KeyF") this.openHarp();
      if (e.code === "KeyE") this.interact();
      if (e.code === "Tab" || e.code === "KeyZ") this.toggleLock();
      if (e.code === "Escape") this.pause();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; });
    const c = this.renderer.domElement;
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("mousedown", (e) => {
      this.wake();
      if (this.state === "talk") { this.nextLine(); return; }
      if (this.state !== "play") return;
      if (e.button === 0) { this.mouse.left = true; this.swing(); }
      if (e.button === 2) this.mouse.right = true;
    });
    window.addEventListener("mouseup", (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
  }

  // --- Building the overworld ---
  private clearArea() {
    this.scene.remove(this.areaGroup);
    this.areaGroup = new THREE.Group();
    this.scene.add(this.areaGroup);
    for (const e of this.enemies) this.scene.remove(e.g);
    for (const s of this.shots) this.scene.remove(s.m);
    for (const b of this.bombsOut) this.scene.remove(b.m);
    for (const p of this.pickups) this.scene.remove(p.m);
    for (const b of this.bits) this.scene.remove(b.m);
    this.enemies = []; this.shots = []; this.bombsOut = []; this.pickups = []; this.bits = []; this.bushes = []; this.npcs = [];
    this.boxes = []; this.circles = []; this.chests = []; this.switches = []; this.blockers = []; this.grid = [];
    this.portal = null; this.boss = null; this.lock = null; this.stairs = null; this.doors = {};
  }
  private loadWorld(at: THREE.Vector3) {
    this.clearArea();
    this.area = "world";
    const still = new THREE.Group();
    const g = this.areaGroup;
    put(new THREE.CircleGeometry(170, 48).rotateX(-Math.PI / 2), toon(0x6ab84a), 0, 0, 0, still);
    put(new THREE.CircleGeometry(32, 30).rotateX(-Math.PI / 2), toon(0xf0f8ff), ICE_DOOR.x, 0.02, ICE_DOOR.z - 8, still);
    // Mountains all around the edge.
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, r = rand(128, 140), h = rand(25, 45);
      put(new THREE.ConeGeometry(rand(16, 24), h, 7), toon(0x7a7a6a), Math.sin(a) * r, h / 2 - 1, Math.cos(a) * r, still);
      put(new THREE.ConeGeometry(6, 8, 7), toon(0xf8f8ff), Math.sin(a) * r, h - 4, Math.cos(a) * r, still);
    }
    // Paths.
    const dirt = toon(0xc8a86a);
    const path = (ax: number, az: number, bx: number, bz: number) => {
      const len = Math.hypot(bx - ax, bz - az);
      const p = put(new THREE.PlaneGeometry(4.5, len).rotateX(-Math.PI / 2), dirt, (ax + bx) / 2, 0.02, (az + bz) / 2, still);
      p.rotation.y = Math.atan2(bx - ax, bz - az);
    };
    path(0, 60, 0, -38); path(0, 0, -80, 0); path(0, -5, 76, -10); path(0, -38, 24, -90); path(-12, 70, -63, 70); path(12, 74, 69, 78);
    put(new THREE.CircleGeometry(24, 30).rotateX(-Math.PI / 2), dirt, VILLAGE.x, 0.03, VILLAGE.z + 6, still);
    // Village houses.
    const house = (x: number, z: number, w: number, d: number, roof: number) => {
      put(new THREE.BoxGeometry(w, 4, d), toon(0xf0e0c0), x, 2, z, still);
      put(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 3.2, 4), toon(roof), x, 5.6, z, still).rotation.y = Math.PI / 4;
      put(new THREE.BoxGeometry(1.3, 2.2, 0.1), toon(0x6a4a2a), x, 1.1, z + d / 2 + 0.05, still);
      for (const sx of [-1, 1]) put(new THREE.BoxGeometry(0.9, 0.9, 0.1), glow(0xfff0a0), x + sx * w * 0.3, 2.4, z + d / 2 + 0.05, still);
      this.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    };
    house(-14, 60, 7, 6, 0xd84a3a);
    house(14, 60, 7, 6, 0x3a7ad8);
    house(-17, 80, 6, 6, 0xe8a830);
    house(17, 80, 6, 6, 0x8a4ad8);
    house(SHOP.x, SHOP.z + 3, 9, 5, 0x3aa85a);
    put(new THREE.BoxGeometry(3, 1, 0.1), toon(0xffe03a), SHOP.x, 4.3, SHOP.z + 5.6, still);
    put(new THREE.CylinderGeometry(1.3, 1.3, 1, 14), toon(0x9a9aa8), VILLAGE.x, 0.5, VILLAGE.z + 6, still);
    put(new THREE.CylinderGeometry(1.0, 1.0, 0.05, 14), glow(0x3a8ad8), VILLAGE.x, 1.0, VILLAGE.z + 6, still);
    this.circles.push({ x: VILLAGE.x, z: VILLAGE.z + 6, r: 1.4 });
    // Trees: the west woods are thick.
    const tree = (x: number, z: number, sc = 1, snowy = false) => {
      if (this.blockedWorld(x, z, 2.5) || this.nearSpecial(x, z)) return;
      put(new THREE.CylinderGeometry(0.4 * sc, 0.55 * sc, 3 * sc, 7), toon(0x6a4a2a), x, 1.5 * sc, z, still);
      if (snowy) put(new THREE.ConeGeometry(2 * sc, 5 * sc, 8), toon(0xe8f0ff), x, 5 * sc, z, still);
      else put(new THREE.SphereGeometry(2.3 * sc, 9, 7), toon(Math.random() < 0.5 ? 0x2a8a3a : 0x3aa84a), x, 4.3 * sc, z, still);
      this.circles.push({ x, z, r: 0.7 * sc });
    };
    // Big landmarks first, so trees stay out of their way.
    this.buildLandmarks(still, g);
    for (let i = 0; i < 130; i++) {
      const x = rand(-115, -50), z = rand(-55, 50);
      if (Math.abs(z) < 5) continue;
      tree(x, z, rand(0.9, 1.4));
    }
    for (let i = 0; i < 25; i++) tree(ICE_DOOR.x + rand(-30, 30), ICE_DOOR.z + rand(-10, 22), rand(0.8, 1.2), true);
    for (let i = 0; i < 45; i++) {
      const a = rand(0, Math.PI * 2), r = rand(25, 110);
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (x < -50 || Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 30 || Math.abs(x) < 7 || Math.abs(z) < 7) continue;
      tree(x, z);
    }
    for (let i = 0; i < 40; i++) {
      const a = rand(0, Math.PI * 2), r = rand(20, 110);
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (Math.abs(x) < 6 || Math.abs(z) < 6 || this.nearSpecial(x, z) || this.blockedWorld(x, z, 2)) continue;
      if (Math.random() < 0.5) { const sc = rand(0.6, 1.4); put(new THREE.DodecahedronGeometry(sc), toon(0x8a8a8a), x, sc * 0.5, z, still); this.circles.push({ x, z, r: sc }); }
      else put(new THREE.SphereGeometry(0.25, 6, 4), toon([0xff6a8a, 0xffe03a, 0xffffff][i % 3]), x, 0.2, z, still);
    }
    g.add(bake(still));
    // Bushes to cut with your sword.
    for (let i = 0; i < 70; i++) {
      const a = rand(0, Math.PI * 2), r = rand(12, 105);
      const p = new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r);
      if (this.blockedWorld(p.x, p.z, 1) || this.nearSpecial(p.x, p.z)) continue;
      const m = put(new THREE.SphereGeometry(0.7, 8, 6), toon(0x3a9a3a), p.x, 0.5, p.z, g);
      this.bushes.push({ pos: p, m, cut: false, t: 0 });
    }
    // People in the village.
    const wren = buildPerson(0x8a3ad8, false, 0x5a2a8a, 0xe0e0e0);
    wren.position.set(VILLAGE.x + 6, 0, VILLAGE.z - 2);
    wren.rotation.y = -0.6;
    g.add(wren);
    this.npcs.push({ pos: wren.position, g: wren, name: "Grandma Wren", talk: () => this.talkWren() });
    const bramble = buildPerson(0x3aa85a, true, null, 0x8a5a2a);
    bramble.position.set(SHOP.x, 0, SHOP.z);
    g.add(bramble);
    this.npcs.push({ pos: bramble.position, g: bramble, name: "Mr. Bramble", talk: () => this.showShop() });
    const juniper = buildPerson(0xff8ab8, false, null, 0xd86a2a);
    juniper.scale.setScalar(0.7);
    juniper.position.set(-8, 0, 70);
    g.add(juniper);
    this.npcs.push({ pos: juniper.position, g: juniper, name: "Juniper", talk: () => { const teach = this.save.done[0] && !this.save.songs.includes("swift"); this.say(this.juniperLines(), teach ? () => this.teach("swift") : undefined); } });
    this.pos.copy(at);
    this.spawnT = 0;
    for (let i = 0; i < 8; i++) this.spawnFieldEnemy();
  }
  private nearSpecial(x: number, z: number) {
    return [TEMPLE_DOOR, CAVE, ICE_DOOR, TOWER_DOOR, CRYPT_DOOR, STAIRS, TABLET, VILLAGE].some((p) => Math.hypot(x - p.x, z - p.z) < 12);
  }
  private buildLandmarks(still: THREE.Group, g: THREE.Group) {
    const s = this.save;
    // 1. The temple in the woods.
    const stone = toon(0x8a9a8a);
    put(new THREE.BoxGeometry(16, 10, 14), stone, -90, 5, 0, still);
    put(new THREE.ConeGeometry(12, 7, 4), toon(0x5a7a5a), -90, 13.5, 0, still).rotation.y = Math.PI / 4;
    for (const z of [-4.5, 4.5]) put(new THREE.CylinderGeometry(0.8, 0.9, 9, 8), stone, -81.5, 4.5, z, still);
    this.boxes.push({ x0: -98, x1: -82, z0: -7, z1: 7 });
    const td = put(new THREE.BoxGeometry(0.5, 6, 5), toon(0x4a5a4a), -81.8, 3, 0, g);
    put(new THREE.TorusGeometry(0.8, 0.12, 6, 16), glow(0x8affc8), -0.3, 0.5, 0, td).rotation.y = Math.PI / 2;
    td.visible = !s.templeOpen;
    this.doors.temple = td;
    // 2. The fire mountain with the cave and its eye.
    put(new THREE.ConeGeometry(30, 40, 10), toon(0x7a5a4a), MOUNTAIN.x, 20, MOUNTAIN.z, still);
    put(new THREE.ConeGeometry(8, 8, 10), glow(0xff6a2a), MOUNTAIN.x, 38, MOUNTAIN.z, still);
    this.circles.push({ x: MOUNTAIN.x, z: MOUNTAIN.z, r: 27.5 });
    put(new THREE.BoxGeometry(2, 7, 8), toon(0x1a1010), CAVE.x + 0.8, 3.5, CAVE.z, still);
    const gate = new THREE.Group();
    gate.position.set(CAVE.x - 0.3, 2.5, CAVE.z);
    for (let k = -2; k <= 2; k++) put(new THREE.BoxGeometry(0.3, 5, 0.25), toon(0x3a3a3a), 0, 0, k * 1, gate);
    put(new THREE.BoxGeometry(0.35, 0.3, 5), toon(0x3a3a3a), 0, 1.5, 0, gate);
    g.add(gate);
    gate.visible = !s.gateOpen;
    this.doors.gate = gate;
    this.caveEye = put(new THREE.SphereGeometry(0.7, 14, 10), toon(0x5a4a3a), CAVE.x - 0.4, 6.4, CAVE.z, g);
    put(new THREE.SphereGeometry(0.35, 10, 8), glow(0xff3a3a), -0.45, 0, 0, this.caveEye);
    // 3. The ice peak with a cracked boulder in front of the cave.
    put(new THREE.ConeGeometry(19, 34, 10), toon(0xb8d0e8), ICE_PEAK.x, 17, ICE_PEAK.z, still);
    put(new THREE.ConeGeometry(7, 9, 10), toon(0xffffff), ICE_PEAK.x, 30, ICE_PEAK.z, still);
    this.circles.push({ x: ICE_PEAK.x, z: ICE_PEAK.z, r: 18.5 });
    put(new THREE.BoxGeometry(6, 6, 2), toon(0x1a2a3a), ICE_DOOR.x, 3, ICE_DOOR.z - 1.6, still);
    const boulder = put(new THREE.DodecahedronGeometry(2.4), toon(0x8a8a9a), ICE_DOOR.x, 1.8, ICE_DOOR.z + 0.6, g);
    for (let k = 0; k < 4; k++) put(new THREE.BoxGeometry(0.12, 1.4, 0.1), glow(0x1a1a1a), rand(-1, 1), rand(-0.5, 0.8), 2.2, boulder).rotation.z = rand(-0.8, 0.8);
    boulder.visible = !s.boulderOpen;
    this.doors.boulder = boulder;
    // 4. The Sky Tower.
    put(new THREE.CylinderGeometry(6, 7, 34, 14), toon(0xd8d8e8), TOWER.x, 17, TOWER.z, still);
    put(new THREE.ConeGeometry(8, 8, 14), toon(0x3a7ad8), TOWER.x, 38, TOWER.z, still);
    for (let k = 0; k < 5; k++) put(new THREE.BoxGeometry(0.6, 1.4, 0.6), glow(0xfff0a0), TOWER.x + 6.3 * Math.cos(k * 1.3), 8 + k * 5, TOWER.z + 6.3 * Math.sin(k * 1.3), still);
    this.circles.push({ x: TOWER.x, z: TOWER.z, r: 7 });
    const tw = put(new THREE.BoxGeometry(0.4, 4.5, 3.2), toon(0x5a6a9a), TOWER_DOOR.x - 0.3, 2.25, TOWER_DOOR.z, g);
    put(new THREE.TorusGeometry(0.6, 0.1, 6, 16), glow(0x8ad8ff), 0.25, 0.6, 0, tw).rotation.y = Math.PI / 2;
    tw.visible = !s.towerOpen;
    this.doors.tower = tw;
    // 5. The graveyard and crypt.
    for (let k = 0; k < 14; k++) {
      const x = CRYPT.x - 16 + (k % 5) * 4, z = CRYPT.z - 14 + Math.floor(k / 5) * 5;
      put(new THREE.BoxGeometry(1, 1.4, 0.3), toon(0x8a8a98), x, 0.7, z, still);
      this.circles.push({ x, z, r: 0.6 });
    }
    put(new THREE.BoxGeometry(9, 6, 9), toon(0x5a5a6a), CRYPT.x, 3, CRYPT.z, still);
    put(new THREE.ConeGeometry(7, 4, 4), toon(0x3a3a4a), CRYPT.x, 8, CRYPT.z, still).rotation.y = Math.PI / 4;
    this.boxes.push({ x0: CRYPT.x - 4.5, x1: CRYPT.x + 4.5, z0: CRYPT.z - 4.5, z1: CRYPT.z + 4.5 });
    const cd = put(new THREE.BoxGeometry(0.4, 4, 3), toon(0x2a2a3a), CRYPT_DOOR.x + 0.4, 2, CRYPT_DOOR.z, g);
    put(new THREE.OctahedronGeometry(0.4), glow(0xb86aff), -0.25, 0.8, 0, cd);
    cd.visible = !s.cryptOpen;
    this.doors.crypt = cd;
    // 6. The stairway of light to the Sky Castle (only after 5 shards).
    if (s.done.slice(0, 5).every(Boolean)) {
      const st = new THREE.Group();
      put(new THREE.CylinderGeometry(2.5, 2.5, 120, 20, 1, true), glow(0xfff0a0, 0.35), 0, 60, 0, st);
      put(new THREE.CylinderGeometry(2.6, 2.6, 0.2, 20), glow(0xfff0a0), 0, 0.1, 0, st);
      for (let k = 0; k < 20; k++) put(new THREE.BoxGeometry(2, 0.2, 1), glow(0xffffff, 0.7), Math.cos(k * 0.6) * 1.2, k * 3, Math.sin(k * 0.6) * 1.2, st).rotation.y = -k * 0.6;
      st.position.copy(STAIRS);
      g.add(st);
      this.stairs = st;
    }
    // The old tablet with the Song of Sun.
    put(new THREE.BoxGeometry(2.4, 3.2, 0.6), toon(0x9a9aa8), TABLET.x, 1.6, TABLET.z, still);
    put(new THREE.CircleGeometry(0.6, 16), glow(0xffd23a), TABLET.x, 2.2, TABLET.z + 0.31, still);
    this.boxes.push({ x0: TABLET.x - 1.2, x1: TABLET.x + 1.2, z0: TABLET.z - 0.3, z1: TABLET.z + 0.3 });
  }
  private blockedWorld(x: number, z: number, r: number): boolean {
    if (Math.hypot(x, z) > WORLD_R - r) return true;
    for (const b of this.boxes) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return true;
    for (const c of this.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    if (!this.save.gateOpen && x > CAVE.x - 1 - r && Math.abs(z - CAVE.z) < 3) return true;
    if (!this.save.boulderOpen && Math.hypot(x - ICE_DOOR.x, z - ICE_DOOR.z - 0.6) < 2.4 + r) return true;
    return false;
  }
  private spawnFieldEnemy() {
    const night = this.save.night;
    for (let tries = 0; tries < 20; tries++) {
      const a = rand(0, Math.PI * 2), r = rand(20, 100);
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 35 || Math.hypot(x - this.pos.x, z - this.pos.z) < 20 || this.blockedWorld(x, z, 1)) continue;
      this.spawnEnemy(night && Math.random() < 0.6 ? "skeleton" : Math.random() < 0.2 ? "bat" : "slime", x, z);
      return;
    }
  }

  // --- Building a dungeon ---
  private cell(c: number, r: number) { return this.grid[r]?.[c] ?? "#"; }
  private cpos(c: number, r: number) { return new THREE.Vector3(c * CELL + CELL / 2, 0, r * CELL + CELL / 2); }
  private loadDungeon(i: number) {
    this.clearArea();
    this.area = i;
    const d = DUNGEONS[i];
    this.grid = d.map.slice();
    this.smallKeys = 0;
    this.bossKey = false;
    const still = new THREE.Group();
    const floor = toon(d.floor), wall = toon(d.wall), wallTop = toon(new THREE.Color(d.wall).multiplyScalar(0.7).getHex());
    const tile = toon(new THREE.Color(d.floor).multiplyScalar(1.15).getHex());
    let start = new THREE.Vector3();
    this.grid.forEach((row, r) => [...row].forEach((ch, c) => {
      const p = this.cpos(c, r);
      if (ch === "#") {
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dc, dr]) => this.cell(c + dc, r + dr) !== "#");
        if (near) { put(new THREE.BoxGeometry(CELL, 3, CELL), wall, p.x, 1.5, p.z, still); put(new THREE.BoxGeometry(CELL, 0.2, CELL), wallTop, p.x, 3.1, p.z, still); }
        return;
      }
      if (ch === "~") { put(new THREE.BoxGeometry(CELL, 0.2, CELL), glow(d.hazard), p.x, -0.25, p.z, still); return; }
      put(new THREE.BoxGeometry(CELL, 0.2, CELL), floor, p.x, -0.1, p.z, still);
      if ((c + r) % 2 === 0) put(new THREE.BoxGeometry(CELL - 0.1, 0.01, CELL - 0.1), tile, p.x, 0.005, p.z, still);
      if (ch === "@") start = p.clone();
      if (ch === "E") put(new THREE.BoxGeometry(CELL, 0.05, CELL), glow(0x8ae8ff, 0.5), p.x, 0.03, p.z, still);
      if (ch === "K" || ch === "I" || ch === "B") this.makeChest(p, ch);
      if (/[1-6]/.test(ch)) this.makeSwitch(ch, p, Number(ch) >= 4);
      if (/[a-f]/.test(ch) || ch === "L" || ch === "D" || ch === "C") this.makeBlocker(c, r, ch);
      if (ch === "s") this.spawnEnemy("slime", p.x, p.z);
      if (ch === "z") this.spawnEnemy("skeleton", p.x, p.z);
      if (ch === "v") this.spawnEnemy("bat", p.x, p.z);
      if (ch === "W") {
        if (this.save.done[i]) this.makePortal(p);
        else this.spawnEnemy(d.boss, p.x, p.z - (d.boss === "plant" ? 1.5 : 0));
      }
    }));
    this.grid.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch !== "#" || (c * 7 + r * 3) % 9 !== 0) return;
      const n = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([dc, dr]) => this.cell(c + dc, r + dr) === ".");
      if (!n) return;
      const p = this.cpos(c, r).add(new THREE.Vector3(n[0] * (CELL / 2 + 0.1), 0, n[1] * (CELL / 2 + 0.1)));
      put(new THREE.ConeGeometry(0.18, 0.5, 6), glow(0xffa030), p.x, 2.2, p.z, still);
    }));
    this.areaGroup.add(bake(still));
    this.pos.copy(start);
    this.yaw = Math.PI;
    this.toast(`${d.emoji} ${d.name}`, 3);
  }
  private makeChest(p: THREE.Vector3, kind: "K" | "I" | "B") {
    const g = new THREE.Group();
    g.position.copy(p);
    const big = kind !== "K";
    const sc = big ? 1.3 : 1;
    const col = big ? 0x2a4a8a : 0x8a5a2a;
    put(new THREE.BoxGeometry(1.2 * sc, 0.7 * sc, 0.8 * sc), toon(col), 0, 0.35 * sc, 0, g);
    put(new THREE.BoxGeometry(1.25 * sc, 0.1, 0.85 * sc), toon(0xe8b830), 0, 0.1, 0, g);
    const lid = new THREE.Group();
    lid.position.set(0, 0.7 * sc, -0.4 * sc);
    put(new THREE.BoxGeometry(1.2 * sc, 0.25 * sc, 0.8 * sc), toon(col), 0, 0.12 * sc, 0.4 * sc, lid);
    put(new THREE.BoxGeometry(0.2, 0.25, 0.1), toon(0xe8b830), 0, 0.1, 0.82 * sc, lid);
    g.add(lid);
    this.areaGroup.add(g);
    this.chests.push({ kind, lid, open: false, pos: p });
    this.circles.push({ x: p.x, z: p.z, r: 0.8 * sc });
  }
  private makeSwitch(ch: string, p: THREE.Vector3, eye: boolean) {
    if (eye) {
      put(new THREE.CylinderGeometry(0.5, 0.6, 2.2, 8), toon(0x7a7a7a), p.x, 1.1, p.z, this.areaGroup);
      const m = put(new THREE.SphereGeometry(0.55, 14, 10), toon(0xf0f0f0), p.x, 2.7, p.z, this.areaGroup);
      put(new THREE.SphereGeometry(0.28, 10, 8), glow(0xff3a3a), 0, 0, 0.42, m);
      m.rotation.y = Math.PI;
      this.switches.push({ ch, pos: new THREE.Vector3(p.x, 2.7, p.z), eye, on: false, mesh: m });
    } else {
      put(new THREE.CylinderGeometry(0.4, 0.5, 0.6, 8), toon(0x7a7a7a), p.x, 0.3, p.z, this.areaGroup);
      const m = put(new THREE.OctahedronGeometry(0.5), glow(0xff5a8a), p.x, 1.2, p.z, this.areaGroup);
      this.switches.push({ ch, pos: new THREE.Vector3(p.x, 1.2, p.z), eye, on: false, mesh: m });
    }
    this.circles.push({ x: p.x, z: p.z, r: 0.6 });
  }
  private makeBlocker(c: number, r: number, ch: string) {
    const p = this.cpos(c, r);
    const across = this.cell(c - 1, r) !== "#" && this.cell(c + 1, r) !== "#";
    const g = new THREE.Group();
    g.position.copy(p);
    if (ch === "C") {
      put(new THREE.BoxGeometry(CELL, 3, CELL), toon(new THREE.Color(DUNGEONS[this.area as number].wall).multiplyScalar(0.85).getHex()), 0, 1.5, 0, g);
      for (let k = 0; k < 5; k++) {
        const crack = put(new THREE.BoxGeometry(across ? 0.1 : CELL + 0.02, rand(0.6, 1.4), across ? CELL + 0.02 : 0.1), glow(0x1a1a1a), across ? 0 : rand(-0.8, 0.8), rand(0.8, 2.2), across ? rand(-0.8, 0.8) : 0, g);
        crack.rotation.set(across ? rand(-0.6, 0.6) : 0, 0, across ? 0 : rand(-0.6, 0.6));
      }
    } else if (ch === "L" || ch === "D") {
      const door = put(new THREE.BoxGeometry(across ? 0.4 : CELL, 3, across ? CELL : 0.4), toon(ch === "D" ? 0x5a2a6a : 0x6a4a2a), 0, 1.5, 0, g);
      const lock = put(new THREE.BoxGeometry(0.6, 0.7, 0.6), toon(ch === "D" ? 0xe8b830 : 0xb8b8c0), 0, -0.1, 0, door);
      if (ch === "D") put(new THREE.OctahedronGeometry(0.35), glow(0xff3a5a), 0, 0.6, 0, lock);
    } else {
      for (let k = -1; k <= 1; k++) put(new THREE.CylinderGeometry(0.1, 0.1, 3, 6), toon(0x9a9aa8), across ? 0 : k * 0.9, 1.5, across ? k * 0.9 : 0, g);
      put(new THREE.BoxGeometry(across ? 0.3 : CELL, 0.2, across ? CELL : 0.3), toon(0x9a9aa8), 0, 2.8, 0, g);
    }
    this.areaGroup.add(g);
    this.blockers.push({ c, r, ch, mesh: g, open: false });
  }
  private openBlocker(b: Blocker) {
    if (b.open) return;
    b.open = true;
    this.beep(300, 600, 0.4, 0.06);
    if (b.ch === "C") { b.mesh.visible = false; return; }
    const start = this.time;
    const anim = () => {
      const t = Math.min(1, (this.time - start) / 0.8);
      b.mesh.position.y = -3.2 * t;
      if (t < 1) requestAnimationFrame(anim);
    };
    anim();
  }
  private blockedDungeon(x: number, z: number, r: number, hazardOk = false): boolean {
    for (const [dx, dz] of [[r, r], [r, -r], [-r, r], [-r, -r]]) {
      const c = Math.floor((x + dx) / CELL), rr = Math.floor((z + dz) / CELL);
      const ch = this.cell(c, rr);
      if (ch === "#" || (ch === "~" && !hazardOk)) return true;
      if (/[a-fLDC]/.test(ch)) { const b = this.blockers.find((o) => o.c === c && o.r === rr); if (b && !b.open) return true; }
    }
    for (const c of this.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    return false;
  }
  private blocked(x: number, z: number, r: number) { return this.area === "world" ? this.blockedWorld(x, z, r) : this.blockedDungeon(x, z, r); }

  // --- Enemies ---
  private spawnEnemy(kind: EKind, x: number, z: number) {
    const g = new THREE.Group();
    const parts: Record<string, THREE.Object3D> = {};
    let hp = 2;
    if (kind === "slime") {
      const b = put(new THREE.SphereGeometry(0.6, 14, 10), toon(Math.random() < 0.5 ? 0x5ad86a : 0x5a9aff, { transparent: true, opacity: 0.85 }), 0, 0.5, 0, g);
      b.scale.y = 0.75;
      parts.body = b;
      for (const sx of [-0.18, 0.18]) put(new THREE.SphereGeometry(0.09, 8, 6), glow(0x1a1a2a), sx, 0.6, 0.5, g);
      hp = 2;
    } else if (kind === "skeleton" || kind === "knight") {
      const knight = kind === "knight";
      const bone = toon(knight ? 0x3a3a4a : 0xeee8d8);
      put(new THREE.BoxGeometry(0.42, 0.42, 0.4), bone, 0, 1.85, 0, g);
      for (const sx of [-0.1, 0.1]) put(new THREE.BoxGeometry(0.1, 0.1, 0.05), glow(knight ? 0xb86aff : 0xff4a4a), sx, 1.88, 0.2, g);
      if (knight) {
        put(new THREE.BoxGeometry(0.7, 0.8, 0.45), bone, 0, 1.3, 0, g);
        put(new THREE.ConeGeometry(0.12, 0.5, 6), toon(0x6a2a8a), 0, 2.25, 0, g);
        const shield = new THREE.Group();
        shield.position.set(-0.45, 1.3, 0.35);
        put(new THREE.BoxGeometry(0.1, 1.1, 0.8), toon(0x4a3a6a), 0, 0, 0, shield).rotation.y = Math.PI / 2;
        put(new THREE.OctahedronGeometry(0.18), glow(0xb86aff), 0, 0, 0.08, shield);
        g.add(shield);
      } else {
        put(new THREE.BoxGeometry(0.08, 0.8, 0.08), bone, 0, 1.25, 0, g);
        for (let k = 0; k < 4; k++) put(new THREE.BoxGeometry(0.5 - k * 0.05, 0.05, 0.25), bone, 0, 1.5 - k * 0.14, 0, g);
      }
      for (const sx of [-0.14, 0.14]) put(new THREE.BoxGeometry(knight ? 0.2 : 0.07, 0.85, knight ? 0.2 : 0.07), bone, sx, 0.42, 0, g);
      const arm = new THREE.Group();
      arm.position.set(knight ? 0.45 : 0.32, 1.55, 0);
      put(new THREE.BoxGeometry(knight ? 0.18 : 0.07, 0.6, knight ? 0.18 : 0.07), bone, 0, -0.3, 0, arm);
      put(new THREE.BoxGeometry(0.07, knight ? 1.4 : 0.9, 0.03), knight ? glow(0xb86aff) : toon(0x9a9aa0), 0, knight ? -1.2 : -0.95, 0, arm);
      g.add(arm);
      parts.arm = arm;
      hp = 4;
      if (knight) { g.scale.setScalar(2); hp = 14; }
    } else if (kind === "bat") {
      put(new THREE.SphereGeometry(0.3, 10, 8), toon(0x4a2a5a), 0, 0, 0, g);
      for (const sx of [-1, 1]) parts[sx < 0 ? "wl" : "wr"] = put(new THREE.BoxGeometry(0.6, 0.05, 0.35), toon(0x3a1a4a), sx * 0.45, 0, 0, g);
      for (const sx of [-0.1, 0.1]) put(new THREE.SphereGeometry(0.06, 6, 4), glow(0xffe03a), sx, 0.06, 0.26, g);
      hp = 1;
    } else if (kind === "plant") {
      put(new THREE.CylinderGeometry(2.2, 2.6, 1.2, 14), toon(0x5a3a2a), 0, 0.6, 0, g);
      const neck = new THREE.Group();
      neck.position.y = 1.2;
      g.add(neck);
      put(new THREE.CylinderGeometry(0.4, 0.6, 3.5, 10), toon(0x3a8a3a), 0, 1.75, 0, neck);
      const head = new THREE.Group();
      head.position.y = 3.8;
      neck.add(head);
      put(new THREE.SphereGeometry(1.5, 16, 12), toon(0x8a3a6a), 0, 0, 0, head);
      for (let k = 0; k < 8; k++) put(new THREE.SphereGeometry(0.8, 8, 6), toon(0xff6aa8), Math.cos((k / 8) * Math.PI * 2) * 1.6, Math.sin((k / 8) * Math.PI * 2) * 1.6, -0.3, head).scale.set(1, 1, 0.3);
      put(new THREE.SphereGeometry(0.7, 12, 8), glow(0x2a0a1a), 0, -0.5, 1.2, head).scale.set(1.3, 0.6, 0.5);
      const eye = put(new THREE.SphereGeometry(0.55, 14, 10), toon(0xfff8e0), 0, 0.5, 1.25, head);
      put(new THREE.SphereGeometry(0.25, 10, 8), glow(0xff3a3a), 0, 0, 0.42, eye);
      const lid = put(new THREE.SphereGeometry(0.6, 14, 10), toon(0x8a3a6a), 0, 0.5, 1.25, head);
      parts.neck = neck; parts.head = head; parts.eye = eye; parts.lid = lid;
      for (let k = 0; k < 6; k++) put(new THREE.ConeGeometry(0.3, 1.5, 6), toon(0x2a6a2a), Math.cos(k) * 2.5, 0.7, Math.sin(k) * 2.5, g).rotation.z = Math.cos(k) * 0.6;
      hp = 12;
    } else if (kind === "golem") {
      const rock = toon(0x4a3a3a);
      put(new THREE.BoxGeometry(2.4, 2.4, 1.6), rock, 0, 3, 0, g);
      put(new THREE.BoxGeometry(1.4, 1.2, 1.2), rock, 0, 4.8, 0.1, g);
      for (const sx of [-0.3, 0.3]) put(new THREE.BoxGeometry(0.3, 0.2, 0.1), glow(0xff8a2a), sx, 4.9, 0.72, g);
      parts.core = put(new THREE.OctahedronGeometry(0.6), glow(0xff5a1a), 0, 3.1, 0.85, g);
      for (const sx of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(sx * 1.6, 4, 0);
        put(new THREE.BoxGeometry(0.9, 2.6, 0.9), rock, 0, -1.2, 0, arm);
        put(new THREE.BoxGeometry(1.2, 1, 1.2), rock, 0, -2.7, 0, arm);
        g.add(arm);
        parts[sx < 0 ? "armL" : "armR"] = arm;
      }
      for (const sx of [-0.6, 0.6]) put(new THREE.BoxGeometry(0.9, 1.8, 0.9), rock, sx, 0.9, 0, g);
      for (let k = 0; k < 6; k++) put(new THREE.BoxGeometry(0.1, rand(0.5, 1.2), 0.05), glow(0xff6a1a), rand(-1, 1), rand(2.2, 3.8), 0.81, g).rotation.z = rand(-0.6, 0.6);
      hp = 12;
    } else if (kind === "wolf") {
      const fur = toon(0xe8f0ff), dark = toon(0x8aa8c8);
      const body = new THREE.Group();
      g.add(body);
      put(new THREE.BoxGeometry(1.6, 1.5, 3.2), fur, 0, 1.9, 0, body);
      put(new THREE.BoxGeometry(1.3, 1.3, 1.3), fur, 0, 2.5, 2.0, body);
      put(new THREE.BoxGeometry(0.8, 0.6, 0.9), dark, 0, 2.2, 2.9, body);
      for (const sx of [-0.4, 0.4]) {
        put(new THREE.ConeGeometry(0.25, 0.7, 4), fur, sx, 3.4, 1.8, body);
        put(new THREE.BoxGeometry(0.2, 0.15, 0.05), glow(0x5ae8ff), sx * 0.8, 2.7, 2.66, body);
      }
      for (let k = 0; k < 5; k++) put(new THREE.ConeGeometry(0.2, 0.7, 4), toon(0xa8e0ff), 0, 2.8, -1.2 + k * 0.6, body).rotation.x = -0.4;
      const tail = put(new THREE.BoxGeometry(0.4, 0.4, 1.6), fur, 0, 2.4, -2.2, body);
      tail.rotation.x = 0.5;
      const legs: THREE.Mesh[] = [];
      for (const [lx, lz] of [[-0.55, 1.1], [0.55, 1.1], [-0.55, -1.1], [0.55, -1.1]]) { const l = put(new THREE.BoxGeometry(0.45, 1.3, 0.45), dark, lx, 0.65, lz, body); legs.push(l); }
      parts.body = body;
      legs.forEach((l, k) => (parts[`leg${k}`] = l));
      hp = 12;
    } else if (kind === "hawk") {
      const feather = toon(0x8a6a3a), white = toon(0xf0f0f0);
      put(new THREE.SphereGeometry(1, 14, 10), feather, 0, 0, 0, g).scale.set(1, 0.9, 1.6);
      put(new THREE.SphereGeometry(0.65, 12, 10), white, 0, 0.5, 1.3, g);
      put(new THREE.ConeGeometry(0.2, 0.6, 6), toon(0xffc83a), 0, 0.35, 2.0, g).rotation.x = Math.PI / 2;
      for (const sx of [-0.25, 0.25]) put(new THREE.SphereGeometry(0.12, 8, 6), glow(0xffd23a), sx, 0.65, 1.8, g);
      for (const sx of [-1, 1]) {
        const w = new THREE.Group();
        w.position.set(sx * 0.8, 0.2, 0);
        put(new THREE.BoxGeometry(3, 0.15, 1.4), feather, sx * 1.5, 0, 0, w);
        put(new THREE.BoxGeometry(1.4, 0.16, 1.2), white, sx * 2.7, 0, -0.1, w);
        g.add(w);
        parts[sx < 0 ? "wl" : "wr"] = w;
      }
      put(new THREE.BoxGeometry(1.2, 0.1, 1.2), white, 0, 0, -1.8, g);
      hp = 12;
    } else if (kind === "sorcerer") {
      const robe = toon(0x3a1a5a);
      put(new THREE.ConeGeometry(1.2, 3.2, 12), robe, 0, 1.6, 0, g);
      put(new THREE.SphereGeometry(0.55, 12, 10), toon(0x1a0a2a), 0, 3.5, 0, g);
      for (const sx of [-0.2, 0.2]) put(new THREE.SphereGeometry(0.09, 8, 6), glow(0xff3aff), sx, 3.55, 0.45, g);
      put(new THREE.ConeGeometry(0.6, 1.5, 10), robe, 0, 4.5, -0.1, g).rotation.x = -0.25;
      put(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6), toon(0x6a4a2a), 0.9, 2.0, 0.3, g);
      parts.orb = put(new THREE.SphereGeometry(0.35, 12, 10), glow(0xc86aff), 0.9, 3.8, 0.3, g);
      hp = 16;
    }
    g.position.set(x, 0, z);
    this.scene.add(g);
    const e: Enemy = { kind, g, pos: g.position, hp, max: hp, yaw: 0, state: "idle", t: rand(0.5, 1.5), kb: new THREE.Vector3(), hurtT: 0, y: kind === "bat" ? 1.6 : kind === "hawk" ? 6 : 0, parts, stunT: 0, shootT: 2, dir: new THREE.Vector3(), summoned: false, stunHits: 0 };
    this.enemies.push(e);
    if (BOSSES.includes(kind)) this.boss = e;
    return e;
  }
  private inBossRoom() { return this.area !== "world" && Math.floor(this.pos.z / CELL) <= 4; }
  private bossRoomSpot(): THREE.Vector3 {
    const cells: THREE.Vector3[] = [];
    this.grid.forEach((row, r) => { if (r <= 4) [...row].forEach((ch, c) => { if (ch === "." || ch === "W") cells.push(this.cpos(c, r)); }); });
    return cells[Math.floor(Math.random() * cells.length)].clone();
  }
  private updateEnemies(dt: number) {
    for (const e of [...this.enemies]) {
      const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z;
      const d = Math.hypot(dx, dz);
      const face = Math.atan2(dx, dz);
      e.hurtT = Math.max(0, e.hurtT - dt);
      e.t -= dt;
      if (e.kind === "plant") { this.updatePlant(e, dt, face); continue; }
      if (e.kind === "golem") { this.updateGolem(e, dt, d, face); continue; }
      if (e.kind === "wolf") { this.updateWolf(e, dt, d, face); continue; }
      if (e.kind === "hawk") { this.updateHawk(e, dt, d, face); continue; }
      if (e.kind === "sorcerer") { this.updateSorcerer(e, dt, face); continue; }
      const awake = e.kind === "knight" ? this.inBossRoom() : d < (this.area === "world" ? 14 : 11);
      let mx = 0, mz = 0;
      if (e.kind === "slime") {
        if (e.t <= 0) { e.t = rand(0.8, 1.4); e.state = "hop"; e.yaw = awake ? face : rand(0, 6.28); }
        if (e.state === "hop" && e.t > 0.4) { mx = Math.sin(e.yaw) * 3.2; mz = Math.cos(e.yaw) * 3.2; }
        e.g.position.y = e.state === "hop" && e.t > 0.4 ? Math.sin(((e.t - 0.4) / 0.6) * Math.PI) * 0.6 : 0;
        if (d < 1.1 && e.g.position.y < 0.3) this.hurt(1, e.pos);
      } else if (e.kind === "bat") {
        e.y = 1.6 + Math.sin(this.time * 4 + e.t) * 0.4;
        if (awake) { mx = Math.sin(face) * 3.6 + Math.sin(this.time * 5) * 2; mz = Math.cos(face) * 3.6 + Math.cos(this.time * 4) * 2; }
        e.yaw = face;
        e.parts.wl.rotation.z = Math.sin(this.time * 25) * 0.6;
        e.parts.wr.rotation.z = -Math.sin(this.time * 25) * 0.6;
        if (d < 1 && this.hurt(1, e.pos)) e.kb.set(-Math.sin(face) * 8, 0, -Math.cos(face) * 8);
        e.g.position.y = e.y;
      } else {
        // Skeletons and the Phantom Knight.
        const knight = e.kind === "knight";
        e.stunT = Math.max(0, e.stunT - dt);
        const arm = e.parts.arm;
        if (e.stunT > 0) { e.g.position.y = -0.6; e.g.rotation.x = 0.3; arm.rotation.x = 0.5; e.g.rotation.y = e.yaw; continue; }
        e.g.rotation.x = 0;
        const reach = knight ? 3.6 : 1.8;
        if (e.state === "idle" || e.state === "walk") {
          e.state = awake ? "walk" : "idle";
          if (awake) {
            // The knight turns slowly, so you can roll behind it.
            e.yaw = knight ? e.yaw + THREE.MathUtils.clamp(angDiff(face, e.yaw), -1.4 * dt, 1.4 * dt) : face;
            if (d > reach) { const sp = knight ? 2.4 : 2.8; mx = Math.sin(e.yaw) * sp; mz = Math.cos(e.yaw) * sp; }
            else { e.state = "windup"; e.t = knight ? 0.8 : 0.6; }
          }
          arm.rotation.x = -0.4;
        } else if (e.state === "windup") {
          arm.rotation.x = -2.6;
          if (e.t <= 0) {
            e.state = "rest"; e.t = knight ? 1.1 : 0.8;
            if (d < reach + 0.6 && Math.abs(angDiff(face, e.yaw)) < 1.1) this.hurt(knight ? 2 : 1, e.pos);
          }
        } else {
          arm.rotation.x = 0.4;
          if (e.t <= 0) e.state = "walk";
        }
        e.g.position.y = mx || mz ? Math.abs(Math.sin(this.time * 9)) * 0.1 : 0;
      }
      const nx = e.pos.x + (mx + e.kb.x) * dt, nz = e.pos.z + (mz + e.kb.z) * dt;
      const rad = e.kind === "knight" ? 0.9 : 0.4;
      if (!this.blocked(nx, e.pos.z, rad)) e.pos.x = nx;
      if (!this.blocked(e.pos.x, nz, rad)) e.pos.z = nz;
      e.kb.multiplyScalar(Math.max(0, 1 - dt * 8));
      e.g.rotation.y = e.yaw;
      if (e.kind !== "knight") e.g.scale.setScalar(e.hurtT > 0 ? 1.15 : 1);
    }
  }
  private updatePlant(e: Enemy, dt: number, face: number) {
    const p = e.parts;
    e.stunT = Math.max(0, e.stunT - dt);
    if (e.stunT > 0) { p.neck.rotation.x = THREE.MathUtils.lerp(p.neck.rotation.x, 1.35, dt * 6); p.lid.visible = true; return; }
    p.neck.rotation.x = THREE.MathUtils.lerp(p.neck.rotation.x, Math.sin(this.time * 1.5) * 0.15, dt * 4);
    e.yaw = face;
    e.g.rotation.y = face;
    p.head.rotation.z = Math.sin(this.time * 2) * 0.1;
    if (!this.inBossRoom()) { p.lid.visible = true; return; }
    if (e.state !== "eye") {
      p.lid.visible = true;
      e.shootT -= dt;
      if (e.shootT <= 0) { e.shootT = 1.3; this.enemyShot(this.partPos(e, "head"), "seed"); }
      if (e.t <= 0) { e.state = "eye"; e.t = 2.6; this.toast("👁️ Its eye is open! Shoot it with your bow (R)!", 2); }
    } else {
      p.lid.visible = false;
      if (e.t <= 0) { e.state = "idle"; e.t = rand(2.5, 3.5); }
    }
  }
  private partPos(e: Enemy, part: string): THREE.Vector3 { const v = new THREE.Vector3(); e.parts[part].getWorldPosition(v); return v; }
  private updateGolem(e: Enemy, dt: number, d: number, face: number) {
    const p = e.parts;
    e.stunT = Math.max(0, e.stunT - dt);
    p.core.scale.setScalar(e.stunT > 0 ? 1.5 + Math.sin(this.time * 12) * 0.2 : 1);
    if (e.stunT > 0) {
      e.g.position.y = THREE.MathUtils.lerp(e.g.position.y, -1.3, dt * 6);
      e.g.rotation.x = THREE.MathUtils.lerp(e.g.rotation.x, 0.35, dt * 6);
      return;
    }
    e.g.position.y = THREE.MathUtils.lerp(e.g.position.y, 0, dt * 6);
    e.g.rotation.x = THREE.MathUtils.lerp(e.g.rotation.x, 0, dt * 6);
    if (!this.inBossRoom()) return;
    if (e.state === "idle" || e.state === "walk") {
      e.state = "walk";
      e.yaw = face;
      if (d > 3.4) {
        const nx = e.pos.x + Math.sin(face) * 2.2 * dt, nz = e.pos.z + Math.cos(face) * 2.2 * dt;
        if (!this.blocked(nx, nz, 1.2)) { e.pos.x = nx; e.pos.z = nz; }
        p.armL.rotation.x = Math.sin(this.time * 4) * 0.4; p.armR.rotation.x = -Math.sin(this.time * 4) * 0.4;
      }
      e.shootT -= dt;
      if (e.shootT <= 0 && d > 5) { e.shootT = 3.5; this.enemyShot(e.pos.clone().setY(4.5), "fire"); }
      if (d <= 3.6) { e.state = "windup"; e.t = 0.9; this.toastOnce("👊 Roll away! (Space)"); }
    } else if (e.state === "windup") {
      p.armR.rotation.x = -2.8; p.armL.rotation.x = -2.8;
      if (e.t <= 0) {
        e.state = "rest"; e.t = 1;
        p.armR.rotation.x = 0.3; p.armL.rotation.x = 0.3;
        this.beep(120, 40, 0.5, 0.15);
        this.burst(e.pos.clone().add(new THREE.Vector3(Math.sin(e.yaw) * 2.5, 0.3, Math.cos(e.yaw) * 2.5)), 0x8a6a5a, 14);
        if (d < 4.4) this.hurt(2, e.pos, false);
      }
    } else if (e.t <= 0) e.state = "walk";
    e.g.rotation.y = e.yaw;
  }
  private updateWolf(e: Enemy, dt: number, d: number, face: number) {
    const body = e.parts.body;
    e.stunT = Math.max(0, e.stunT - dt);
    const legSwing = (sp: number) => { for (let k = 0; k < 4; k++) e.parts[`leg${k}`].rotation.x = Math.sin(this.time * sp + (k % 2) * Math.PI) * 0.6; };
    if (e.stunT > 0) { body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, 1.3, dt * 8); body.position.y = -0.6; return; }
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, 0, dt * 8);
    body.position.y = 0;
    if (!this.inBossRoom()) return;
    if (e.state === "idle" || e.state === "prowl") {
      e.state = "prowl";
      // Circle around you, then pounce.
      const side = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face));
      const want = d > 7 ? 1 : d < 5 ? -1 : 0;
      const mv = side.multiplyScalar(3.5).add(new THREE.Vector3(Math.sin(face) * want * 3, 0, Math.cos(face) * want * 3));
      const nx = e.pos.x + mv.x * dt, nz = e.pos.z + mv.z * dt;
      if (!this.blocked(nx, nz, 1.3)) { e.pos.x = nx; e.pos.z = nz; }
      e.yaw = face;
      legSwing(10);
      if (e.t <= 0) { e.state = "windup"; e.t = 0.7; this.toast("🐺 It's about to charge! Roll out of the way!", 1.2); }
    } else if (e.state === "windup") {
      e.yaw = face;
      body.position.y = -0.3;
      e.dir.set(Math.sin(face), 0, Math.cos(face));
      if (e.t <= 0) { e.state = "charge"; e.t = 1.4; this.beep(200, 400, 0.3, 0.08); }
    } else if (e.state === "charge") {
      legSwing(22);
      const nx = e.pos.x + e.dir.x * 15 * dt, nz = e.pos.z + e.dir.z * 15 * dt;
      if (this.blocked(nx, nz, 1.3)) {
        e.stunT = 3.5; e.state = "prowl"; e.t = rand(2, 3);
        this.beep(100, 40, 0.5, 0.15);
        this.burst(e.pos.clone().add(e.dir.clone().multiplyScalar(2)).setY(2), 0xe8f0ff, 20);
        this.toast("💫 Frostfang crashed into the wall! Attack!", 2);
      } else { e.pos.x = nx; e.pos.z = nz; }
      if (d < 2.2) this.hurt(2, e.pos);
      if (e.t <= 0) { e.state = "prowl"; e.t = rand(1.5, 2.5); }
    }
    e.g.rotation.y = e.yaw;
  }
  private updateHawk(e: Enemy, dt: number, d: number, face: number) {
    e.stunT = Math.max(0, e.stunT - dt);
    const flap = (sp: number, amt: number) => { e.parts.wl.rotation.z = Math.sin(this.time * sp) * amt; e.parts.wr.rotation.z = -Math.sin(this.time * sp) * amt; };
    if (e.stunT > 0) { e.y = THREE.MathUtils.lerp(e.y, 0.7, dt * 6); e.g.position.y = e.y; e.g.rotation.z = 0.5; flap(3, 0.2); return; }
    e.g.rotation.z = 0;
    if (!this.inBossRoom()) { e.g.position.y = e.y; flap(10, 0.6); return; }
    const center = this.bossCenter();
    if (e.state === "idle" || e.state === "circle") {
      e.state = "circle";
      const a = this.time * 0.9;
      const want = center.clone().add(new THREE.Vector3(Math.sin(a) * 4, 0, Math.cos(a) * 3));
      e.pos.lerp(want, Math.min(1, dt * 2));
      e.y = THREE.MathUtils.lerp(e.y, 6.5, dt * 2);
      e.yaw = Math.atan2(want.x - e.pos.x, want.z - e.pos.z) || e.yaw;
      flap(9, 0.6);
      e.shootT -= dt;
      if (e.shootT <= 0) { e.shootT = 1.8; this.enemyShot(e.pos.clone().setY(e.y), "seed"); }
      if (e.t <= 0) {
        if (Math.random() < 0.5) { e.state = "hover"; e.t = 2.4; this.toast("🎯 It's hovering low! Shoot it (R)!", 1.6); }
        else { e.state = "swoop"; e.t = 1.2; e.dir.copy(this.pos).sub(e.pos).setY(0); }
      }
    } else if (e.state === "hover") {
      e.y = THREE.MathUtils.lerp(e.y, 2.6, dt * 4);
      e.yaw = face;
      flap(14, 0.8);
      if (e.t <= 0) { e.state = "circle"; e.t = rand(2.5, 4); }
    } else if (e.state === "swoop") {
      const k = 1 - e.t / 1.2;
      e.y = 6.5 - Math.sin(k * Math.PI) * 5.4;
      const nx = e.pos.x + e.dir.x * dt / 1.2 * 1.4, nz = e.pos.z + e.dir.z * dt / 1.2 * 1.4;
      if (!this.blockedDungeon(nx, nz, 0.5, true)) { e.pos.x = nx; e.pos.z = nz; }
      e.yaw = Math.atan2(e.dir.x, e.dir.z);
      flap(4, 0.2);
      if (d < 1.8 && e.y < 2.5) this.hurt(1, e.pos);
      if (e.t <= 0) { e.state = "circle"; e.t = rand(2.5, 4); }
    }
    e.g.position.y = e.y;
    e.g.rotation.y = e.yaw;
  }
  private bossCenter() { const w = this.grid.findIndex((r) => r.includes("W")); return this.cpos(this.grid[w].indexOf("W"), w); }
  private updateSorcerer(e: Enemy, dt: number, face: number) {
    e.stunT = Math.max(0, e.stunT - dt);
    const orb = e.parts.orb as THREE.Mesh;
    if (e.stunT > 0) { e.y = THREE.MathUtils.lerp(e.y, 0, dt * 6); e.g.position.y = e.y; e.g.rotation.x = 0.4; orb.scale.setScalar(1); return; }
    e.g.rotation.x = 0;
    if (!this.inBossRoom()) return;
    e.y = 0.8 + Math.sin(this.time * 2) * 0.3;
    e.yaw = face;
    if (!e.summoned && e.hp <= e.max / 2) {
      e.summoned = true;
      this.toast("🦇 He called bats to help him!", 2);
      for (let k = 0; k < 3; k++) { const p = this.bossRoomSpot(); this.spawnEnemy("bat", p.x, p.z); }
      this.boss = e;
    }
    if (e.state === "idle" || e.state === "float") {
      e.state = "float";
      orb.scale.setScalar(1);
      e.shootT -= dt;
      if (e.shootT <= 0) { e.shootT = 1.6; this.enemyShot(this.partPos(e, "orb"), "fire"); }
      if (e.t <= 0) {
        if (Math.random() < 0.45) { e.state = "charge"; e.t = 2.6; this.toast("🔮 He's charging a big spell! Shoot him (R)!", 2); }
        else {
          this.burst(e.pos.clone().setY(2), 0xb86aff, 16);
          let p = this.bossRoomSpot();
          for (let k = 0; k < 8 && p.distanceTo(this.pos.clone().setY(0)) < 5; k++) p = this.bossRoomSpot();
          e.pos.copy(p);
          this.burst(e.pos.clone().setY(2), 0xb86aff, 16);
          this.beep(800, 300, 0.3, 0.05);
          e.t = rand(2, 3.5);
        }
      }
    } else if (e.state === "charge") {
      orb.scale.setScalar(1 + (1 - e.t / 2.6) * 2.5);
      if (e.t <= 0) {
        e.state = "float"; e.t = rand(2, 3);
        const from = this.partPos(e, "orb");
        const to = this.pos.clone().setY(1.1);
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), glow(0xc86aff));
        m.position.copy(from);
        this.scene.add(m);
        this.shots.push({ m, vel: to.sub(from).normalize().multiplyScalar(8), life: 4, mine: false, kind: "big" });
      }
    }
    e.g.position.y = e.y;
    e.g.rotation.y = e.yaw;
  }
  private enemyShot(from: THREE.Vector3, kind: "seed" | "fire") {
    const to = this.pos.clone().setY(1.1);
    const m = new THREE.Mesh(new THREE.SphereGeometry(kind === "fire" ? 0.45 : 0.3, 10, 8), kind === "fire" ? glow(0xff7a2a) : toon(0x6a3a1a));
    m.position.copy(from);
    this.scene.add(m);
    this.shots.push({ m, vel: to.sub(from).normalize().multiplyScalar(kind === "fire" ? 9 : 11), life: 4, mine: false, kind });
    this.beep(kind === "fire" ? 200 : 400, 150, 0.2, 0.05);
  }
  /** Returns true if it hurt. */
  private damageEnemy(e: Enemy, dmg: number, from: THREE.Vector3, how: "sword" | "arrow" | "bomb" | "reflect"): boolean {
    const boss = BOSSES.includes(e.kind);
    if (e.kind === "golem" && e.stunT <= 0) {
      if (how === "bomb") { e.stunT = 4.5; e.state = "walk"; this.toast("💥 It's cracked! Hit the glowing core with your sword!", 2.5); this.jingle([660, 880]); }
      else { this.clang(e.pos.clone().setY(3)); if (how === "sword") this.toastOnce("🪨 Too hard! Use a bomb (B)!"); }
      return false;
    }
    if (e.kind === "knight" && e.stunT <= 0) {
      const toHit = Math.atan2(from.x - e.pos.x, from.z - e.pos.z);
      const behind = Math.abs(angDiff(toHit, e.yaw)) > 1.7;
      if (how === "bomb") { e.stunT = 3.5; this.toast("💥 It's knocked down! Attack!", 2); }
      else if (!behind) { this.clang(e.pos.clone().setY(2.6)); this.toastOnce("🛡️ Its shield blocks! Roll (Space) behind it and hit its back!"); return false; }
    }
    if ((e.kind === "plant" || e.kind === "wolf" || e.kind === "hawk" || e.kind === "sorcerer") && e.stunT <= 0) {
      if (how === "reflect" && e.kind === "sorcerer") { e.stunT = 3.5; e.state = "float"; this.toast("🪞 Bounced right back at him! Now hit him!", 2); }
      else { this.clang(e.pos.clone().setY(e.kind === "hawk" ? e.y : 2)); return false; }
    }
    if (boss && e.hurtT > 0) return false;
    e.hp -= boss ? Math.ceil(dmg / 2) : dmg;
    e.hurtT = boss ? 0.35 : 0.2;
    // Bosses only take a few hits each time they're stunned, then get back up.
    if (boss && e.stunT > 0 && how !== "bomb" && how !== "reflect" && ++e.stunHits >= 4) { e.stunT = 0.01; e.stunHits = 0; this.toastOnce("It got back up!"); }
    if (!boss) {
      const dir = e.pos.clone().sub(from).setY(0).normalize();
      e.kb.set(dir.x * 10, 0, dir.z * 10);
      if (e.state === "windup") { e.state = "rest"; e.t = 0.5; }
    }
    this.beep(300, 120, 0.15, 0.08);
    this.burst(e.pos.clone().setY(e.kind === "bat" || e.kind === "hawk" ? e.y : 1.2), 0xffffff, 6);
    if (e.hp <= 0) this.killEnemy(e);
    return true;
  }
  private clang(at: THREE.Vector3) { this.beep(1200, 900, 0.15, 0.04, 0, "triangle"); this.burst(at, 0xffffff, 5); }
  private killEnemy(e: Enemy) {
    this.enemies.splice(this.enemies.indexOf(e), 1);
    this.scene.remove(e.g);
    if (this.lock === e) this.lock = null;
    const at = e.pos.clone().setY(e.kind === "bat" ? e.y : 0.8);
    this.burst(at, e.kind === "slime" ? 0x5ad86a : 0xeee8d8, 14);
    if (e === this.boss) { this.bossDefeated(e); return; }
    const r = Math.random();
    if (r < 0.45) this.drop(at, "coin");
    else if (r < 0.6 && this.hp < this.save.maxHp) this.drop(at, "heart");
    else if (r < 0.72 && this.has("bow")) this.drop(at, "arrows");
    else if (r < 0.8 && this.has("bombs")) this.drop(at, "bombs");
    if (Math.random() < 0.5) this.drop(at, "coin");
  }
  private bossDefeated(e: Enemy) {
    this.boss = null;
    for (const o of [...this.enemies]) { this.scene.remove(o.g); this.burst(o.pos.clone().setY(1), 0xffffff, 6); }
    this.enemies = [];
    this.fanfare();
    this.burst(e.pos.clone().setY(3), 0xffe03a, 50);
    const i = this.area as number;
    this.toast(`🏆 You beat ${DUNGEONS[i].bossName}! 💎 Sky Shard ${this.shards() + 1}/6`, 3.5);
    this.drop(e.pos.clone().setY(1), "container");
    this.save.done[i] = true;
    this.store();
    this.makePortal(this.bossCenter().add(new THREE.Vector3(0, 0, 3)));
    const lines: string[][] = [
      ["✨ A gentle voice fills the room... ✨", "Lumi the Spirit: Thank you, Arlo. The forest can breathe again.", "Lumi: Take this song with you. When you're hurt, play it to heal.", "🎵 Lumi plays a gentle song on your harp... Now you try!", "Lumi: Next, find the stone tablet in the north field. And the cave in the east mountain... its eye only opens under the moon."],
      ["Lumi: Two shards! You're getting strong, Arlo.", "Lumi: Far to the north there's an icy peak. A cracked boulder blocks its cave. I bet your new bombs could fix that!"],
      ["Lumi: The ice cave is free! Here's a song the wind taught me.", "🎵 Lumi hums a windy tune... Play it on your harp!", "Lumi: Play it at the door of the Sky Tower, south-west of the village."],
      ["Lumi: Four shards! The silver light suits you.", "Lumi: You'll face scary monsters now. Take the Song of Thunder: it zaps every monster near you!", "⚡ Lumi's song crackles like a storm... Play it on your harp!", "Lumi: The last shard on the ground is in the crypt, in the south-east graveyard. Its door only opens at night, with the Song of Opening."],
      ["Lumi: Five shards! Look up, Arlo...", "Lumi: A stairway of light has appeared in the middle of the field. It leads to the Sky Castle, where the Void Sorcerer is hiding!"],
      ["✨ The Sky Crystal shines again! ✨", "Lumi: Arlo, you did it! All six shards are home, and the Void Sorcerer is gone.", "Lumi: The whole kingdom thanks you, hero!", "🎉 YOU WIN! You can keep exploring as long as you want."],
    ];
    setTimeout(() => this.say(lines[i], () => { if (i === 0) this.teach("healing"); if (i === 2) this.teach("wind"); if (i === 3) this.teach("thunder"); }), 1500);
  }
  private makePortal(p: THREE.Vector3) {
    const g = new THREE.Group();
    put(new THREE.TorusGeometry(1.3, 0.15, 8, 28).rotateX(Math.PI / 2), glow(0x8ae8ff), 0, 0.2, 0, g);
    put(new THREE.CylinderGeometry(1.2, 1.2, 3, 20, 1, true), glow(0x8ae8ff, 0.35), 0, 1.5, 0, g);
    g.position.copy(p).setY(0);
    this.areaGroup.add(g);
    this.portal = g;
  }

  // --- Arlo's moves ---
  private swing() {
    if (this.swingT >= 0 || this.rollT >= 0) return;
    if (!this.lock) {
      let best: Enemy | null = null, bd = 3.5;
      for (const e of this.enemies) { const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z); if (d < bd && !BOSSES.includes(e.kind)) { bd = d; best = e; } }
      if (best) this.yaw = Math.atan2(best.pos.x - this.pos.x, best.pos.z - this.pos.z);
    }
    this.swingT = 0;
    this.swingHit = false;
    this.beep(700, 300, 0.12, 0.03);
  }
  private swordHits() {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const inArc = (x: number, z: number, range: number) => {
      const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
      return d < range && (d < 0.8 || (dx * fx + dz * fz) / d > 0.2);
    };
    const dmg = this.swordDmg();
    for (const e of [...this.enemies]) {
      if (e.kind === "plant") { const h = this.partPos(e, "head"); if (e.stunT > 0 && inArc(h.x, h.z, 3.2)) this.damageEnemy(e, dmg, this.pos, "sword"); continue; }
      if (e.kind === "hawk" && e.y > 2.2) continue;
      if (e.kind === "sorcerer" && e.stunT <= 0) { if (inArc(e.pos.x, e.pos.z, 2.8)) this.clang(e.pos.clone().setY(2)); continue; }
      const range = e.kind === "golem" || e.kind === "wolf" ? 3.8 : e.kind === "knight" ? 3 : e.kind === "hawk" ? 3.2 : 2.6;
      if (inArc(e.pos.x, e.pos.z, range)) this.damageEnemy(e, dmg, this.pos, "sword");
    }
    for (const b of this.bushes) {
      if (b.cut || !inArc(b.pos.x, b.pos.z, 2.4)) continue;
      b.cut = true; b.t = 30; b.m.visible = false;
      this.burst(b.pos.clone().setY(0.5), 0x3a9a3a, 8);
      const r = Math.random();
      if (r < 0.3) this.drop(b.pos.clone().setY(0.5), "coin");
      else if (r < 0.4 && this.hp < this.save.maxHp) this.drop(b.pos.clone().setY(0.5), "heart");
      else if (r < 0.5 && this.has("bow")) this.drop(b.pos.clone().setY(0.5), "arrows");
    }
    for (const s of this.switches) if (!s.eye && inArc(s.pos.x, s.pos.z, 2.6)) this.hitSwitch(s);
  }
  private roll() {
    if (this.rollT >= 0) return;
    const mv = this.moveInput();
    if (mv.lengthSq() > 0) this.rollDir.copy(mv); else this.rollDir.set(Math.sin(this.yaw), Math.cos(this.yaw));
    this.rollDir.normalize();
    this.rollT = 0;
    this.swingT = -1;
    this.beep(300, 200, 0.15, 0.03);
  }
  private targetPos(e: Enemy): THREE.Vector3 {
    if (e.kind === "plant") return this.partPos(e, "eye");
    if (e.kind === "sorcerer") return e.pos.clone().setY(e.y + 2.5);
    return e.pos.clone().setY(e.kind === "bat" || e.kind === "hawk" ? e.y : e.kind === "golem" ? 3 : e.kind === "knight" ? 2.4 : e.kind === "wolf" ? 2 : 0.9);
  }
  private autoTarget(): THREE.Vector3 | null {
    if (this.lock) return this.targetPos(this.lock);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let best: THREE.Vector3 | null = null, bs = 0.85;
    const consider = (p: THREE.Vector3) => {
      const dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.5 || d > 30) return;
      const dot = (dx * fx + dz * fz) / d;
      if (dot > bs) { bs = dot; best = p; }
    };
    for (const e of this.enemies) consider(this.targetPos(e));
    for (const s of this.switches) if (!s.on) consider(s.pos);
    if (this.area === "world" && !this.save.gateOpen) consider(this.caveEye.position);
    return best;
  }
  private shoot() {
    if (!this.has("bow")) { this.toast("You don't have a bow yet."); return; }
    if (this.save.arrows <= 0) { this.toastOnce("🏹 Out of arrows! Wait a moment, a magic arrow will appear."); return; }
    this.save.arrows--;
    const from = this.pos.clone().setY(1.3).add(new THREE.Vector3(Math.sin(this.yaw) * 0.6, 0, Math.cos(this.yaw) * 0.6));
    const tgt = this.autoTarget();
    const dir = tgt ? tgt.clone().sub(from).normalize() : new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    if (tgt) this.yaw = Math.atan2(dir.x, dir.z);
    const light = this.has("light");
    const m = new THREE.Mesh(new THREE.BoxGeometry(light ? 0.12 : 0.06, light ? 0.12 : 0.06, 0.9), light ? glow(0xfff0a0) : toon(0xe8d8b0));
    m.position.copy(from);
    m.lookAt(from.clone().add(dir));
    this.scene.add(m);
    this.shots.push({ m, vel: dir.multiplyScalar(30), life: 1.5, mine: true, kind: "arrow" });
    this.hero.bow.visible = true;
    setTimeout(() => (this.hero.bow.visible = false), 400);
    this.beep(900, 500, 0.12, 0.04);
  }
  private placeBomb() {
    if (!this.has("bombs")) { this.toast("You don't have bombs yet."); return; }
    if (this.save.bombs <= 0) { this.toast("💣 Out of bombs!"); return; }
    this.save.bombs--;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), toon(0x2a2a4a));
    put(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), toon(0xc8a86a), 0, 0.45, 0, m);
    m.position.copy(this.pos).add(new THREE.Vector3(Math.sin(this.yaw) * 1.2, 0.4, Math.cos(this.yaw) * 1.2));
    this.scene.add(m);
    this.bombsOut.push({ m, t: 2.2 });
    this.toastOnce("💣 Run!");
  }
  private explode(b: Bomb) {
    const p = b.m.position.clone();
    this.scene.remove(b.m);
    this.burst(p, 0xff8a2a, 30);
    this.burst(p, 0x5a5a5a, 15);
    this.beep(150, 40, 0.6, 0.18);
    const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), glow(0xffa03a, 0.6));
    ring.position.copy(p);
    this.scene.add(ring);
    const st = this.time;
    const grow = () => { const t = (this.time - st) / 0.3; ring.scale.setScalar(1 + t * 2.5); (ring.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - t); if (t < 1) requestAnimationFrame(grow); else this.scene.remove(ring); };
    grow();
    for (const e of [...this.enemies]) if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < (BOSSES.includes(e.kind) ? 4.5 : 3.3)) this.damageEnemy(e, 3, p, "bomb");
    if (Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < 2.8) this.hurt(2, p, false);
    for (const bl of this.blockers) if (bl.ch === "C" && !bl.open && this.cpos(bl.c, bl.r).distanceTo(p.clone().setY(0)) < 3.8) { this.openBlocker(bl); this.jingle([523, 659, 784]); this.toast("💥 The wall broke open!"); }
    if (this.area === "world" && !this.save.boulderOpen && Math.hypot(p.x - ICE_DOOR.x, p.z - ICE_DOOR.z - 0.6) < 5) {
      this.save.boulderOpen = true; this.store();
      this.doors.boulder.visible = false;
      this.burst(ICE_DOOR.clone().setY(2), 0x8a8a9a, 30);
      this.fanfare();
      this.toast("💥 The boulder blew up! The ice cave is open!", 3);
    }
  }
  private hitSwitch(s: Switch) {
    if (s.on) return;
    s.on = true;
    const mat = s.mesh.material as THREE.MeshBasicMaterial;
    s.mesh.material = s.eye ? toon(0x5a5a5a) : glow(0x5aff8a);
    void mat;
    if (s.eye) s.mesh.scale.y = 0.2;
    this.jingle([784, 1047]);
    const gate = DUNGEONS[this.area as number].links[s.ch];
    for (const b of this.blockers) if (b.ch === gate) this.openBlocker(b);
    this.toast(s.eye ? "👁️ Bullseye! Something opened..." : "💎 Click! Something opened...");
  }
  private toggleLock() {
    if (this.lock) { this.lock = null; return; }
    let best: Enemy | null = null, bd = 16;
    for (const e of this.enemies) { const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z); if (d < bd) { bd = d; best = e; } }
    this.lock = best;
    if (best) this.beep(1000, 1300, 0.08, 0.04);
  }
  private hurt(n: number, from: THREE.Vector3, blockable = true): boolean {
    if (this.hurtT > 0 || this.rollT >= 0 || this.state !== "play") return false;
    if (blockable && this.shieldFacing(from)) {
      this.clang(this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 0.6, 1.2, Math.cos(this.yaw) * 0.6)));
      const dir = Math.atan2(from.x - this.pos.x, from.z - this.pos.z);
      this.kb.set(-Math.sin(dir) * 4, 0, -Math.cos(dir) * 4);
      return false;
    }
    const dir = Math.atan2(from.x - this.pos.x, from.z - this.pos.z);
    this.hp -= n;
    this.hurtT = 1.1;
    this.kb.set(-Math.sin(dir) * 9, 0, -Math.cos(dir) * 9);
    this.beep(220, 90, 0.3, 0.1);
    this.ui.red.style.transition = "none";
    this.ui.red.style.opacity = "0.45";
    requestAnimationFrame(() => { this.ui.red.style.transition = "opacity 0.5s"; this.ui.red.style.opacity = "0"; });
    if (this.hp <= 0) this.faint();
    return true;
  }
  private shieldFacing(from: THREE.Vector3) {
    if (!this.blocking) return false;
    const dir = Math.atan2(from.x - this.pos.x, from.z - this.pos.z);
    return Math.abs(angDiff(dir, this.yaw)) < 1.3;
  }
  private faint() {
    this.state = "menu";
    this.store();
    this.menu(`<div style="font-size:50px">😵 Arlo fainted!</div><div style="font-size:21px">Don't give up!</div>`, [
      [this.area === "world" ? "🏘️ Wake up in the village" : "🔁 Try the dungeon again", "#2a8a4a", () => {
        this.hp = this.save.maxHp;
        if (this.area === "world") this.loadWorld(VILLAGE.clone().add(new THREE.Vector3(0, 0, 4)));
        else this.loadDungeon(this.area);
        this.resume();
      }],
      ["🏠 Title screen", "#3a4a6a", () => this.showTitle()],
    ]);
  }

  // --- Items to pick up ---
  private drop(at: THREE.Vector3, kind: Pickup["kind"]) {
    let m: THREE.Mesh;
    if (kind === "coin") m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), toon(0xffd23a, { emissive: 0x6a4a00 }));
    else if (kind === "heart" || kind === "container") m = new THREE.Mesh(new THREE.SphereGeometry(kind === "container" ? 0.6 : 0.28, 10, 8), glow(0xff3a5a));
    else if (kind === "arrows") m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.8), toon(0xe8d8b0));
    else m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), toon(0x2a2a4a));
    m.position.copy(at);
    this.scene.add(m);
    this.pickups.push({ m, kind, vel: new THREE.Vector3(rand(-2, 2), rand(4, 6), rand(-2, 2)), t: 0 });
  }
  private updatePickups(dt: number) {
    for (const p of [...this.pickups]) {
      p.t += dt;
      p.vel.y -= 18 * dt;
      p.m.position.addScaledVector(p.vel, dt);
      if (p.m.position.y < 0.3) { p.m.position.y = 0.3; p.vel.set(p.vel.x * 0.5, Math.abs(p.vel.y) * 0.3, p.vel.z * 0.5); }
      p.m.rotation.y += dt * 3;
      if (p.t > 0.5 && Math.hypot(p.m.position.x - this.pos.x, p.m.position.z - this.pos.z) < 1.2) {
        this.scene.remove(p.m);
        this.pickups.splice(this.pickups.indexOf(p), 1);
        const s = this.save;
        if (p.kind === "coin") { s.coins += 1 + Math.floor(Math.random() * 3); this.beep(1000, 1500, 0.08, 0.04); }
        if (p.kind === "heart") { this.hp = Math.min(s.maxHp, this.hp + 2); this.beep(700, 1000, 0.15, 0.05); }
        if (p.kind === "arrows") { s.arrows = Math.min(this.maxArrows(), s.arrows + 5); this.beep(900, 900, 0.1, 0.04); }
        if (p.kind === "bombs") { s.bombs = Math.min(10, s.bombs + 3); this.beep(600, 600, 0.1, 0.04); }
        if (p.kind === "container") { s.maxHp += 2; this.hp = s.maxHp; this.fanfare(); this.toast("❤️ Heart Container! You have one more heart!", 3); this.store(); }
      }
    }
  }

  // --- Talking, chests and doors (E) ---
  private interact() {
    for (const n of this.npcs) if (n.pos.distanceTo(this.pos) < 3) { n.g.rotation.y = Math.atan2(this.pos.x - n.pos.x, this.pos.z - n.pos.z); n.talk(); return; }
    if (this.area === "world" && this.pos.distanceTo(TABLET) < 3.5) {
      if (this.save.songs.includes("sun")) this.say([`The tablet says: 🎵 ${notesText("sun")} 🎵, the Song of Sun.`]);
      else this.say(["An old stone tablet. Some notes are carved on it...", "\"Play this song, and the sun and moon will trade places.\"", "🎵 Try playing the notes on your harp!"], () => this.teach("sun"));
      return;
    }
    for (const c of this.chests) {
      if (c.open || c.pos.distanceTo(this.pos) > 2.4) continue;
      c.open = true;
      c.lid.rotation.x = -1.9;
      if (c.kind === "K") { this.smallKeys++; this.jingle([784, 988, 1175]); this.say(["🗝️ You found a SMALL KEY! It opens one locked door in this dungeon."]); }
      if (c.kind === "B") { this.bossKey = true; this.fanfare(); this.say(["🔑 You found the BOSS KEY! It opens the big door to the boss."]); }
      if (c.kind === "I") {
        this.fanfare();
        const item = DUNGEONS[this.area as number].item;
        if (!this.has(item)) {
          this.save.items.push(item);
          if (item === "bow") this.save.arrows = 30;
          if (item === "bombs") this.save.bombs = 10;
          if (item === "quiver") this.save.arrows = 50;
          this.updateGear();
          this.say(ITEMS[item]);
        } else { this.save.arrows = this.maxArrows(); if (this.has("bombs")) this.save.bombs = 10; this.say(["You refilled your arrows and bombs!"]); }
        this.store();
      }
      return;
    }
  }
  private learn(s: SongId) { if (!this.save.songs.includes(s)) this.save.songs.push(s); this.store(); }
  private say(lines: string[], done?: () => void) {
    this.state = "talk";
    this.dialogLines = lines.slice();
    this.dialogDone = done ?? null;
    this.ui.dialog.style.display = "block";
    this.nextLine(true);
  }
  private nextLine(first = false) {
    if (!first) this.beep(600, 600, 0.04, 0.03);
    const line = this.dialogLines.shift();
    if (line === undefined) {
      this.ui.dialog.style.display = "none";
      this.state = "play";
      const d = this.dialogDone;
      this.dialogDone = null;
      d?.();
      return;
    }
    this.ui.dialog.innerHTML = `${line}<div style="font-size:14px;opacity:0.7;margin-top:6px;text-align:right">▶ E, Space or click</div>`;
  }
  private talkWren() {
    const s = this.save;
    if (!s.songs.includes("opening")) {
      this.say([
        "Grandma Wren: Arlo! Thank goodness you're here.",
        "Grandma Wren: The Sky Crystal that kept our kingdom safe has broken into six shards. Monsters are everywhere now!",
        "Grandma Wren: The shards are hidden in six dungeons. The first one is in the Mossroot Temple, in the west woods.",
        "Grandma Wren: Take this. It's the Sky Harp. It's been in our village for a hundred years.",
        "🪕 You got the SKY HARP! Press H to play it, then use the number keys 1 2 3 4 5.",
        "Grandma Wren: The temple door only opens for a special song: the Song of Opening. Listen closely...",
        "🎵 Now you play it! Follow the notes on the screen.",
        "Grandma Wren: Go west, and play it at the temple door. Be brave!",
      ], () => this.teach("opening"));
    } else if (this.shards() >= 2 && !s.songs.includes("home")) {
      this.say(["Grandma Wren: Two shards already! You must get tired walking so far.", "Grandma Wren: Here's an old lullaby. Play it anywhere, even in a dungeon, and it will bring you home to the village.", "🎵 Grandma Wren hums softly... Now you play it!"], () => this.teach("home"));
    } else this.say([`Grandma Wren: You have ${this.shards()} of the 6 Sky Shards, Arlo.`, `Grandma Wren: ${this.goal().replace("🎯 ", "")}`]);
  }
  private juniperLines(): string[] {
    const s = this.save;
    if (s.done[0] && !s.songs.includes("swift")) return ["Juniper: Arlo, I made up a song! When I play it, I run SO fast.", "Juniper: Here, I'll teach you. It goes up, up, up, twice!"];
    if (!s.done[0]) return ["Juniper: Arlo! At night, skeletons come out in the field. Be careful!", "Juniper: Mr. Bramble's shop is right behind the well. He sells all kinds of stuff!"];
    if (!s.songs.includes("sun")) return ["Juniper: The old stone tablet in the north field has a song carved on it. You should go read it!"];
    return ["Juniper: When I grow up, I want to be a hero like you!", "Juniper: Did you know you can roll with Space? Rolling makes you dodge everything!"];
  }

  // --- The harp ---
  /** Learn a song by playing it: the notes show on screen and you must play them all. */
  private teach(id: SongId) {
    if (this.save.songs.includes(id)) return;
    this.teaching = id;
    this.state = "harp";
    this.notes = [];
    this.hero.harp.visible = true;
    this.drawHarp();
    this.ui.harp.style.display = "block";
  }
  private openHarp() {
    if (!this.save.songs.length) { this.toast("You don't have the harp yet. Talk to Grandma Wren!"); return; }
    this.teaching = null;
    this.state = "harp";
    this.notes = [];
    this.hero.harp.visible = true;
    this.drawHarp();
    this.ui.harp.style.display = "block";
  }
  private closeHarp() {
    this.state = "play";
    this.hero.harp.visible = false;
    this.ui.harp.style.display = "none";
  }
  private playNote(n: number) {
    if (this.songBusy) return;
    this.pluck(NOTE_HZ[n]);
    if (this.teaching) {
      const want = SONGS[this.teaching].notes;
      if (want[this.notes.length] !== n) {
        this.notes = [];
        this.drawHarp(true);
        this.beep(200, 150, 0.25, 0.05);
        return;
      }
      this.notes.push(n);
      this.drawHarp();
      if (this.notes.length === want.length) {
        const id = this.teaching;
        this.songBusy = true;
        setTimeout(() => {
          this.playBack(id);
          setTimeout(() => {
            this.songBusy = false;
            this.teaching = null;
            this.learn(id);
            this.closeHarp();
            this.fanfare();
            this.say([`🎵 You learned the ${SONGS[id].name.toUpperCase()}! ${SONGS[id].emoji}`, `${SONGS[id].what}. Notes: ${notesText(id)}. Press H any time to play it.`]);
          }, 2300);
        }, 350);
      }
      return;
    }
    this.notes.push(n);
    if (this.notes.length > SONG_LEN) this.notes.shift();
    this.drawHarp();
    if (this.notes.length < SONG_LEN) return;
    for (const id of this.save.songs) {
      if (SONGS[id].notes.every((x, i) => x === this.notes[i])) {
        this.songBusy = true;
        setTimeout(() => { this.playBack(id); setTimeout(() => { this.songBusy = false; this.songPlayed(id); }, 2300); }, 350);
        return;
      }
    }
  }
  /** The harp plays the whole song back, with a little harmony and an ending chord. */
  private playBack(id: SongId) {
    const notes = SONGS[id].notes;
    notes.forEach((n, i) => {
      const t = i * 0.28;
      this.pluck(NOTE_HZ[n], t, 0.06);
      this.pluck(NOTE_HZ[n] * 1.5, t + 0.02, 0.025);
    });
    const end = notes.length * 0.28 + 0.15;
    const last = NOTE_HZ[notes[notes.length - 1]];
    for (const m of [1, 1.25, 1.5, 2]) this.pluck(last * m, end, 0.04);
    this.ui.harp.innerHTML += `<div style="font-size:22px;font-weight:900;margin-top:8px;color:#ffe08a">✨ ${SONGS[id].emoji} ${SONGS[id].name}! ✨</div>`;
  }
  private songPlayed(id: SongId) {
    this.closeHarp();
    const s = this.save;
    const near = (p: THREE.Vector3) => this.area === "world" && this.pos.distanceTo(p) < 12;
    if (id === "opening") {
      if (near(TEMPLE_DOOR) && !s.templeOpen) { s.templeOpen = true; this.openDoor("temple", TEMPLE_DOOR, 0x8affc8, "🚪 The temple door opened!"); }
      else if (near(CRYPT_DOOR) && !s.cryptOpen) {
        if (!s.night) this.toast("💀 The crypt door shivers... but it only answers at night.", 3);
        else { s.cryptOpen = true; this.openDoor("crypt", CRYPT_DOOR, 0xb86aff, "🚪 The crypt door creaked open..."); }
      } else this.toast("🎵 The Song of Opening echoes... but there's no magic door here.");
    }
    if (id === "wind") {
      if (near(TOWER_DOOR) && !s.towerOpen) { s.towerOpen = true; this.openDoor("tower", TOWER_DOOR, 0x8ad8ff, "🌪️ The wind blew the tower door open!"); }
      else this.toast("🌪️ A little breeze blows by...");
    }
    if (id === "sun") {
      if (this.area !== "world") { this.toast("🌗 You can't see the sky in here!"); return; }
      s.night = !s.night;
      this.store();
      this.toast(s.night ? "🌙 Night falls... watch out for skeletons!" : "☀️ The sun rises!", 2.5);
    }
    if (id === "healing") {
      if (this.healCd > 0) { this.toast(`💖 The song needs ${Math.ceil(this.healCd)} more seconds to work again.`); return; }
      this.healCd = 30;
      this.hp = Math.min(s.maxHp, this.hp + 4);
      this.burst(this.pos.clone().setY(1.5), 0xff8ab8, 20);
      this.toast("💖 You feel better!");
    }
    const wait = (secs: number) => {
      const left = this.songCd[id] ?? 0;
      if (left > 0) { this.toast(`${SONGS[id].emoji} The song needs ${Math.ceil(left)} more seconds to work again.`); return true; }
      this.songCd[id] = secs;
      return false;
    };
    if (id === "swift") {
      this.swiftT = 20;
      this.burst(this.pos.clone().setY(1), 0xaaffff, 16);
      this.toast("💨 Your feet feel light! Super speed for 20 seconds!", 2.5);
    }
    if (id === "fortune") {
      if (wait(60)) return;
      for (let i = 0; i < 8; i++) this.drop(this.pos.clone().add(new THREE.Vector3(rand(-2, 2), 4, rand(-2, 2))), "coin");
      this.toast("🪙 Coins rain from the sky!", 2.5);
    }
    if (id === "home") {
      this.toast("🏘️ The song carries you home...", 2);
      this.fadeTo(() => this.loadWorld(VILLAGE.clone().add(new THREE.Vector3(0, 0, 4))));
    }
    if (id === "thunder") {
      if (wait(20)) return;
      let hit = 0;
      for (const e of [...this.enemies]) {
        if (BOSSES.includes(e.kind) || Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) > 14) continue;
        this.burst(e.pos.clone().setY(1.5), 0xfff27a, 12);
        if (this.damageEnemy(e, 3, this.pos, "sword")) hit++;
      }
      this.burst(this.pos.clone().setY(3), 0xfff27a, 24);
      this.beep(120, 40, 0.5, 0.08);
      this.toast(hit ? `⚡ KABOOM! Thunder zapped ${hit} monster${hit > 1 ? "s" : ""}!` : "⚡ Thunder rumbles... but no monsters are close.", 2.5);
    }
  }
  private openDoor(key: string, at: THREE.Vector3, color: number, msg: string) {
    this.store();
    this.doors[key].visible = false;
    this.burst(at.clone().setY(3), color, 30);
    this.fanfare();
    this.toast(msg, 3);
  }
  private drawHarp(oops = false) {
    if (this.teaching) {
      const id = this.teaching;
      const want = SONGS[id].notes;
      const slots = want.map((n, i) => {
        const done = i < this.notes.length;
        const next = i === this.notes.length;
        return `<span style="display:inline-block;width:52px;height:52px;line-height:52px;border-radius:50%;margin:4px;font-size:26px;background:${done ? NOTE_COLOR[n] : "transparent"};color:${done ? "#000" : NOTE_COLOR[n]};border:3px ${next ? "solid #fff" : "dashed " + NOTE_COLOR[n]};${next ? "box-shadow:0 0 14px #fff;" : ""}">${n}</span>`;
      }).join("");
      this.ui.harp.innerHTML = `<div style="font-size:26px;font-weight:900">🎓 Learn the ${SONGS[id].emoji} ${SONGS[id].name}</div><div style="font-size:17px;margin:6px 0">Press the number keys in order to finish the song! The glowing circle is your next note.</div><div style="font-weight:900">${slots}</div><div style="font-size:18px;min-height:24px;color:#ff8a8a;font-weight:900">${oops ? "Oops, wrong note! Start again from the first one." : ""}</div>`;
      return;
    }
    const songs = this.save.songs.map((id) => `<div>${SONGS[id].emoji} <b>${SONGS[id].name}</b>: ${SONGS[id].notes.map((n) => `<span style="color:${NOTE_COLOR[n]}">${n}</span>`).join(" ")} <span style="opacity:0.7;font-size:14px">${SONGS[id].what}</span></div>`).join("");
    const played = [0, 1, 2, 3, 4, 5].map((i) => this.notes[i] ? `<span style="display:inline-block;width:44px;height:44px;line-height:44px;border-radius:50%;background:${NOTE_COLOR[this.notes[i]]};color:#000;margin:3px">${this.notes[i]}</span>` : `<span style="display:inline-block;width:44px;height:44px;border-radius:50%;border:2px dashed #fff;margin:3px;vertical-align:middle"></span>`).join("");
    this.ui.harp.innerHTML = `<div style="font-size:26px;font-weight:900">🪕 Sky Harp</div><div style="font-size:16px;margin:4px 0">Press 1 2 3 4 5 to play notes (6 notes make a song) · H or Esc to put it away</div><div style="font-size:24px;font-weight:900">${played}</div><div style="text-align:left;margin-top:8px;font-size:18px;line-height:1.6">${songs}</div>`;
  }

  // --- Each frame ---
  private moveInput(): THREE.Vector2 {
    const k = this.keys;
    const fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const side = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    if (!fwd && !side) return new THREE.Vector2();
    const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);
    return new THREE.Vector2(fx * fwd - fz * side, fz * fwd + fx * side).normalize();
  }
  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    if (this.state === "play") this.update(dt);
    if (this.state === "title") this.camYaw += dt * 0.1;
    // Day and night.
    const world = this.area === "world";
    const want = world ? (this.save.night ? 1 : 0) : DUNGEONS[this.area as number].dark;
    this.nightT += (want - this.nightT) * Math.min(1, dt * 1.5);
    const n = this.nightT;
    const sky = new THREE.Color(0x8ad0ff).lerp(new THREE.Color(world ? 0x0a1030 : 0x0a0808), n);
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, world ? 70 : 30, world ? 220 : 80);
    this.hemi.intensity = 1.5 - n * 0.9;
    this.sun.intensity = 1.8 - n * 1.3;
    this.sun.color.setHex(n > 0.5 ? 0x8aa8ff : 0xfff0d8);
    if (world && this.caveEye) {
      const open = this.save.night && !this.save.gateOpen;
      this.caveEye.scale.y = THREE.MathUtils.lerp(this.caveEye.scale.y, open ? 1 : 0.15, dt * 4);
    }
    if (this.stairs) this.stairs.rotation.y += dt * 0.3;
    // Camera.
    const target = this.pos.clone().setY(1.2);
    const dist = this.boss && this.inBossRoom() ? 14 : 11;
    const camWant = target.clone().add(new THREE.Vector3(Math.sin(this.camYaw) * dist * 0.85, dist, Math.cos(this.camYaw) * dist * 0.85));
    this.camera.position.lerp(camWant, Math.min(1, dt * 6));
    this.camera.lookAt(target);
    for (const b of [...this.bits]) {
      b.life -= dt;
      b.vel.y -= 14 * dt;
      b.m.position.addScaledVector(b.vel, dt);
      if (b.life <= 0) { this.scene.remove(b.m); this.bits.splice(this.bits.indexOf(b), 1); }
    }
    this.toastT -= dt;
    this.ui.toast.style.opacity = this.toastT > 0 ? "1" : "0";
    this.renderer.render(this.scene, this.camera);
  }
  private update(dt: number) {
    const k = this.keys;
    if (k.has("KeyQ")) this.camYaw += dt * 2;
    if (k.has("KeyX")) this.camYaw -= dt * 2;
    this.blocking = (this.mouse.right || k.has("KeyK") || k.has("ShiftLeft") || k.has("ShiftRight")) && this.rollT < 0;
    const mv = this.moveInput();
    let moving = false;
    if (this.rollT >= 0) {
      this.rollT += dt / 0.38;
      this.tryMove(this.rollDir.x * 11 * dt, this.rollDir.y * 11 * dt);
      if (this.rollT >= 1) this.rollT = -1;
    } else if (mv.lengthSq() > 0) {
      const speed = (this.blocking ? 3 : this.swingT >= 0 ? 3.5 : 7) * (this.swiftT > 0 ? 1.7 : 1);
      this.tryMove(mv.x * speed * dt, mv.y * speed * dt);
      if (!this.lock && !this.blocking && this.swingT < 0) this.yaw = Math.atan2(mv.x, mv.y);
      moving = true;
    }
    if (this.lock) {
      if (!this.enemies.includes(this.lock) || Math.hypot(this.lock.pos.x - this.pos.x, this.lock.pos.z - this.pos.z) > 22) this.lock = null;
      else this.yaw = Math.atan2(this.lock.pos.x - this.pos.x, this.lock.pos.z - this.pos.z);
    }
    this.tryMove(this.kb.x * dt, this.kb.z * dt);
    this.kb.multiplyScalar(Math.max(0, 1 - dt * 8));
    if (this.swingT >= 0) {
      this.swingT += dt / 0.28;
      if (!this.swingHit && this.swingT > 0.4) { this.swingHit = true; this.swordHits(); }
      if (this.swingT >= 1) { this.swingT = -1; if (this.mouse.left || k.has("KeyJ")) this.swing(); }
    }
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.healCd = Math.max(0, this.healCd - dt);
    this.swiftT = Math.max(0, this.swiftT - dt);
    for (const k in this.songCd) this.songCd[k as SongId] = Math.max(0, this.songCd[k as SongId]! - dt);
    // Magic arrows: if you're almost out, they slowly come back so you never get stuck.
    if (this.has("bow") && this.save.arrows < 5) { this.arrowT += dt; if (this.arrowT > 3) { this.arrowT = 0; this.save.arrows++; } }
    this.poseHero(moving);
    this.updateEnemies(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    for (const b of [...this.bombsOut]) {
      b.t -= dt;
      b.m.scale.setScalar(1 + (b.t < 0.8 ? Math.sin(this.time * 30) * 0.15 : 0));
      if (b.t <= 0) { this.bombsOut.splice(this.bombsOut.indexOf(b), 1); this.explode(b); }
    }
    for (const b of this.bushes) if (b.cut) { b.t -= dt; if (b.t <= 0) { b.cut = false; b.m.visible = true; } }
    this.lockMark.visible = !!this.lock;
    if (this.lock) {
      const top = this.targetPos(this.lock).y + (this.lock.kind === "golem" ? 3.5 : this.lock.kind === "knight" ? 2.5 : this.lock.kind === "plant" ? 2.5 : 1.6);
      this.lockMark.position.set(this.lock.pos.x, top + Math.sin(this.time * 5) * 0.15, this.lock.pos.z);
      this.lockMark.rotation.y += dt * 4;
    }
    if (this.area === "world") this.updateWorld(dt);
    else this.updateDungeon();
    this.updateHud();
  }
  private tryMove(dx: number, dz: number) {
    if (!this.blocked(this.pos.x + dx, this.pos.z, 0.35)) this.pos.x += dx;
    if (!this.blocked(this.pos.x, this.pos.z + dz, 0.35)) this.pos.z += dz;
  }
  private poseHero(moving: boolean) {
    const h = this.hero;
    h.root.position.copy(this.pos);
    h.root.rotation.y = this.yaw;
    const ph = this.time * 12;
    const run = moving ? 1 : 0;
    h.legs[0].rotation.x = Math.sin(ph) * 0.8 * run;
    h.legs[1].rotation.x = -Math.sin(ph) * 0.8 * run;
    h.body.position.y = Math.abs(Math.sin(ph)) * 0.06 * run;
    h.armL.rotation.set(-0.3 + Math.sin(ph) * 0.3 * run, 0, 0);
    h.armR.rotation.set(-0.3 - Math.sin(ph) * 0.3 * run, 0, 0);
    h.body.rotation.set(0, 0, 0);
    const sw = h.swoosh.material as THREE.MeshBasicMaterial;
    sw.opacity = 0;
    if (this.swingT >= 0) {
      h.armR.rotation.x = -1.45;
      h.armR.rotation.y = THREE.MathUtils.lerp(-1.4, 1.2, this.swingT);
      h.body.rotation.y = THREE.MathUtils.lerp(0.4, -0.4, this.swingT);
      sw.opacity = Math.sin(this.swingT * Math.PI) * 0.7;
    }
    if (this.blocking) { h.armL.rotation.x = -1.5; h.armL.rotation.y = 0.4; }
    if (this.rollT >= 0) { h.body.rotation.x = this.rollT * Math.PI * 2; h.body.position.y = 0.3; h.root.rotation.y = Math.atan2(this.rollDir.x, this.rollDir.y); }
    h.root.visible = this.hurtT <= 0 || Math.floor(this.hurtT * 14) % 2 === 0;
  }
  private updateShots(dt: number) {
    for (const s of [...this.shots]) {
      s.m.position.addScaledVector(s.vel, dt);
      s.life -= dt;
      const p = s.m.position;
      let gone = s.life <= 0 || p.y < 0;
      if (this.area !== "world" && this.blockedDungeon(p.x, p.z, 0.05, true) && !this.circles.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.05)) gone = true;
      if (s.mine) {
        const dmg = s.kind === "arrow" ? (this.has("light") ? 6 : 2) : 3;
        for (const e of [...this.enemies]) {
          if (e.kind === "plant") {
            if (e.state === "eye" && e.stunT <= 0 && this.partPos(e, "eye").distanceTo(p) < 1.1) {
              e.stunT = 4; e.state = "idle"; e.t = 3; gone = true;
              this.jingle([880, 660]);
              this.toast("😵 Thornmaw is stunned! Slash its head with your sword!", 2.5);
            }
            continue;
          }
          const tp = this.targetPos(e);
          const r = e.kind === "golem" || e.kind === "wolf" ? 1.8 : e.kind === "hawk" || e.kind === "knight" || e.kind === "sorcerer" ? 1.5 : 0.9;
          if (Math.hypot(p.x - tp.x, p.z - tp.z) > r || Math.abs(p.y - tp.y) > 1.8) continue;
          gone = true;
          if (s.kind === "big" || s.kind === "fire") { this.damageEnemy(e, dmg, p.clone().sub(s.vel), "reflect"); break; }
          if (e.kind === "hawk" && e.state === "hover" && e.stunT <= 0) { e.stunT = 4.5; e.state = "circle"; e.t = 3; this.jingle([880, 660]); this.toast("🦅 It fell! Hit it with your sword!", 2.2); break; }
          if (e.kind === "sorcerer" && e.state === "charge" && e.stunT <= 0) { e.stunT = 4; e.state = "float"; e.t = 2; this.jingle([880, 660]); this.toast("😵 You broke his spell! Hit him with your sword!", 2.2); break; }
          this.damageEnemy(e, dmg, p.clone().sub(s.vel), "arrow");
          break;
        }
        if (s.kind === "arrow") for (const sw of this.switches) if (!sw.on && sw.pos.distanceTo(p) < 0.9) { this.hitSwitch(sw); gone = true; }
        if (s.kind === "arrow" && this.area === "world" && !this.save.gateOpen && this.caveEye.position.distanceTo(p) < 1.2) {
          gone = true;
          if (this.save.night) { this.save.gateOpen = true; this.openDoor("gate", CAVE, 0xff8a3a, "👁️ Bullseye! The cave gate opened!"); this.caveEye.scale.y = 0.1; }
          else this.toast("The eye is closed tight. It only opens at night...", 2.5);
        }
      } else if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < (s.kind === "big" ? 1.3 : 0.8) && Math.abs(p.y - 1.1) < 1.4) {
        const from = p.clone().sub(s.vel);
        if (this.has("mirror") && (s.kind === "fire" || s.kind === "big") && this.shieldFacing(from)) {
          // The Mirror Shield bounces it back where it came from.
          const back = this.boss ? this.targetPos(this.boss).sub(p).normalize() : s.vel.clone().negate().normalize();
          s.vel.copy(back.multiplyScalar(s.vel.length() * 1.4));
          s.mine = true;
          s.life = 3;
          (s.m.material as THREE.MeshBasicMaterial).color?.setHex(0x8ae8ff);
          this.beep(1500, 2000, 0.15, 0.05);
          continue;
        }
        this.hurt(s.kind === "big" ? 3 : 1, from);
        gone = true;
      }
      if (gone) { this.scene.remove(s.m); this.shots.splice(this.shots.indexOf(s), 1); }
    }
  }
  private updateWorld(dt: number) {
    const s = this.save;
    this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawnT = 6; if (this.enemies.length < (s.night ? 14 : 9)) this.spawnFieldEnemy(); }
    // Doors into dungeons.
    const p = this.pos;
    if (s.templeOpen && p.x < -80.5 && Math.abs(p.z) < 2.6 && p.x > -84) return this.enter(0);
    if (s.gateOpen && p.x > CAVE.x - 1.2 && Math.abs(p.z - CAVE.z) < 2.6) return this.enter(1);
    if (s.boulderOpen && Math.abs(p.x - ICE_DOOR.x) < 2.6 && p.z < ICE_DOOR.z + 0.2) return this.enter(2);
    if (s.towerOpen && Math.hypot(p.x - TOWER_DOOR.x, p.z - TOWER_DOOR.z) < 1.4) return this.enter(3);
    if (s.cryptOpen && Math.hypot(p.x - CRYPT_DOOR.x, p.z - CRYPT_DOOR.z) < 1.4) return this.enter(4);
    if (this.stairs && Math.hypot(p.x - STAIRS.x, p.z - STAIRS.z) < 2.4) return this.enter(5);
    const near = this.npcs.find((n) => n.pos.distanceTo(p) < 3);
    const tablet = p.distanceTo(TABLET) < 3.5;
    this.ui.prompt.textContent = near ? `E: talk to ${near.name}` : tablet ? "E: read the tablet" : "";
    this.ui.prompt.style.display = near || tablet ? "block" : "none";
  }
  private updateDungeon() {
    const c = Math.floor(this.pos.x / CELL), r = Math.floor(this.pos.z / CELL);
    for (const b of this.blockers) {
      if (b.open || (b.ch !== "L" && b.ch !== "D")) continue;
      if (Math.abs(b.c - c) + Math.abs(b.r - r) !== 1) continue;
      if (b.ch === "L") { if (this.smallKeys > 0) { this.smallKeys--; this.openBlocker(b); this.toast("🗝️ Unlocked!"); } else this.toastOnce("🔒 Locked. You need a small key."); }
      if (b.ch === "D") { if (this.bossKey) { this.openBlocker(b); this.toast("🔑 The big door opens... get ready!", 2.5); } else this.toastOnce("🔒 A huge lock! You need the Boss Key."); }
    }
    if (this.cell(c, r) === "E") { this.leaveDungeon(); return; }
    if (this.portal && Math.hypot(this.portal.position.x - this.pos.x, this.portal.position.z - this.pos.z) < 1.2) { this.leaveDungeon(); return; }
    if (this.portal) this.portal.rotation.y += 0.02;
    const chest = this.chests.find((o) => !o.open && o.pos.distanceTo(this.pos) < 2.4);
    this.ui.prompt.textContent = chest ? "E: open the chest" : "";
    this.ui.prompt.style.display = chest ? "block" : "none";
    if (this.boss && this.inBossRoom()) {
      this.ui.bossBar.style.display = "block";
      this.ui.bossName.textContent = DUNGEONS[this.area as number].bossName;
      this.ui.bossFill.style.width = `${Math.max(0, this.boss.hp / this.boss.max) * 100}%`;
    } else this.ui.bossBar.style.display = "none";
  }
  private toastOnce(t: string) { if (this.lastToast === t && this.toastT > 0) return; this.lastToast = t; this.toast(t); }
  private enter(i: number) { if (this.state === "fade") return; this.fadeTo(() => this.loadDungeon(i)); }
  private leaveDungeon() {
    if (this.area === "world" || this.state === "fade") return;
    const i = this.area as number;
    this.fadeTo(() => { this.loadWorld(EXITS[i].clone()); this.yaw = Math.atan2(EXITS[i].x - this.pos.x, 1); });
  }
  private fadeTo(fn: () => void) {
    this.state = "fade";
    this.ui.fade.style.opacity = "1";
    setTimeout(() => { fn(); this.ui.fade.style.opacity = "0"; this.state = "play"; this.ui.bossBar.style.display = "none"; }, 450);
  }
  private burst(at: THREE.Vector3, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), glow(color));
      m.position.copy(at);
      this.scene.add(m);
      this.bits.push({ m, vel: new THREE.Vector3(rand(-4, 4), rand(2, 7), rand(-4, 4)), life: rand(0.4, 0.8) });
    }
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
    this.ui.red = this.div({ position: "fixed", inset: "0", background: "radial-gradient(transparent 45%, #f00)", opacity: "0", pointerEvents: "none", zIndex: "2" });
    const hud = (this.ui.hud = this.div({ position: "fixed", inset: "0", pointerEvents: "none", display: "none", zIndex: "3", textShadow: "0 2px 4px #000" }));
    this.ui.hearts = this.div({ position: "absolute", left: "14px", top: "10px", fontSize: "28px", maxWidth: "45vw" }, hud);
    this.ui.stuff = this.div({ position: "absolute", right: "14px", top: "10px", fontSize: "21px", fontWeight: "900", textAlign: "right", lineHeight: "1.4" }, hud);
    this.ui.goal = this.div({ position: "absolute", left: "14px", top: "54px", fontSize: "17px", fontWeight: "700", maxWidth: "46vw", background: "rgba(0,0,0,0.35)", padding: "6px 10px", borderRadius: "10px" }, hud);
    this.ui.toast = this.div({ position: "absolute", left: "50%", top: "20%", transform: "translateX(-50%)", fontSize: "min(5vw,28px)", fontWeight: "900", textAlign: "center", opacity: "0", transition: "opacity 0.4s", maxWidth: "90vw" }, hud);
    this.ui.prompt = this.div({ position: "absolute", left: "50%", top: "60%", transform: "translateX(-50%)", fontSize: "20px", fontWeight: "900", display: "none", background: "rgba(0,0,0,0.45)", padding: "4px 12px", borderRadius: "10px" }, hud);
    this.ui.help = this.div({ position: "absolute", left: "50%", bottom: "12px", transform: "translateX(-50%)", fontSize: "15px", textAlign: "center", background: "rgba(0,0,0,0.45)", padding: "6px 14px", borderRadius: "12px", lineHeight: "1.5", transition: "opacity 2s" }, hud,
      "WASD move · Click/J sword · Right click/Shift shield · Space roll · Tab/Z lock on<br>R bow · B bomb · H harp · E talk/open · Q/X turn camera · Esc pause");
    this.ui.bossBar = this.div({ position: "absolute", left: "50%", top: "12px", width: "min(60vw,480px)", transform: "translateX(-50%)", display: "none", textAlign: "center", fontWeight: "900", fontSize: "20px" }, hud);
    this.ui.bossName = this.div({}, this.ui.bossBar);
    const bar = this.div({ height: "14px", background: "#300", border: "2px solid #fff", borderRadius: "8px", overflow: "hidden", marginTop: "4px" }, this.ui.bossBar);
    this.ui.bossFill = this.div({ height: "100%", width: "100%", background: "linear-gradient(#ff6a6a,#a01a1a)" }, bar);
    this.ui.dialog = this.div({ position: "fixed", left: "50%", bottom: "60px", transform: "translateX(-50%)", width: "min(92vw,760px)", background: "rgba(15,20,45,0.92)", border: "3px solid #ffe08a", borderRadius: "16px", padding: "16px 20px", fontSize: "21px", lineHeight: "1.45", display: "none", zIndex: "6" });
    this.ui.harp = this.div({ position: "fixed", left: "50%", bottom: "60px", transform: "translateX(-50%)", width: "min(92vw,640px)", background: "rgba(15,20,45,0.92)", border: "3px solid #ffe08a", borderRadius: "16px", padding: "14px 20px", textAlign: "center", display: "none", zIndex: "6" });
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px", background: "rgba(10,20,40,0.6)", zIndex: "7", textAlign: "center" });
    this.ui.fade = this.div({ position: "fixed", inset: "0", background: "#000", opacity: "0", transition: "opacity 0.4s", pointerEvents: "none", zIndex: "8" });
  }
  private goal(): string {
    const s = this.save;
    if (this.area !== "world") {
      const d = DUNGEONS[this.area as number];
      return `${d.emoji} ${d.name} · 🗝️ ${this.smallKeys}${this.bossKey ? " · 🔑 Boss Key" : ""}`;
    }
    const [d1, d2, d3, d4, d5, d6] = s.done;
    if (!s.songs.includes("opening")) return "🎯 Talk to Grandma Wren (purple robe) in the village. Walk up and press E.";
    if (!d1) return s.templeOpen ? "🎯 Go into the Mossroot Temple in the west woods 🌲" : "🎯 Go west to the temple in the woods. Press H and play the Song of Opening at its door.";
    if (!s.songs.includes("sun")) return "🎯 Find the old stone tablet in the north of the field.";
    if (!s.gateOpen) return s.night ? "🎯 It's night! Shoot the big eye over the east cave gate with your bow (R)." : "🎯 The east cave's eye only opens at night. Play the Song of Sun (press H).";
    if (!d2) return "🎯 Go into the Ember Depths cave in the east mountain ⛰️";
    if (!s.boulderOpen) return "🎯 Go to the icy peak in the far north. Blow up the cracked boulder with a bomb (B)!";
    if (!d3) return "🎯 Go into Frostfang Cavern in the icy north ❄️";
    if (!s.towerOpen) return "🎯 Play the Song of Wind (press H) at the Sky Tower door, south-west of the village.";
    if (!d4) return "🎯 Go into the Sky Tower 🌪️";
    if (!s.cryptOpen) return s.night ? "🎯 Play the Song of Opening at the crypt door in the south-east graveyard 💀" : "🎯 The crypt only opens at night. Play the Song of Sun, then the Song of Opening at the crypt door.";
    if (!d5) return "🎯 Go into the Shadow Crypt 💀";
    if (!d6) return "🎯 Climb the stairway of light in the middle of the field to the Sky Castle 🏯";
    return "🎉 You saved the kingdom! Explore as much as you want.";
  }
  private updateHud() {
    const s = this.save;
    let hearts = "";
    for (let i = 0; i < s.maxHp; i += 2) hearts += this.hp >= i + 2 ? "❤️" : this.hp === i + 1 ? "💔" : "🖤";
    this.ui.hearts.textContent = hearts;
    this.ui.stuff.innerHTML = `🪙 ${s.coins} · 💎 ${this.shards()}/6${this.has("bow") ? `<br>🏹 ${s.arrows}` : ""}${this.has("bombs") ? `<br>💣 ${s.bombs}` : ""}${this.area === "world" ? `<br>${s.night ? "🌙 Night" : "☀️ Day"}` : ""}`;
    this.ui.goal.textContent = this.goal();
  }
  private toast(text: string, secs = 2.2) { this.ui.toast.textContent = text; this.toastT = secs; }
  private button(parent: HTMLElement, label: string, color: string, fn: () => void, off = false) {
    const b = document.createElement("button");
    b.innerHTML = label;
    b.disabled = off;
    Object.assign(b.style, { fontFamily: "inherit", fontSize: "21px", fontWeight: "900", color: "#fff", background: off ? "#555" : color, border: "3px solid #ffe08a", borderRadius: "14px", padding: "10px 22px", cursor: off ? "default" : "pointer", minWidth: "320px", opacity: off ? "0.6" : "1", textShadow: "0 1px 3px #000" });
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
  private resume() {
    this.ui.menu.style.display = "none";
    this.ui.hud.style.display = "block";
    this.state = "play";
    this.last = performance.now();
  }
  private pause() {
    this.state = "menu";
    this.keys.clear();
    this.store();
    this.menu(`<div style="font-size:50px">⏸ Paused</div>`, [
      ["▶ Keep playing", "#2a8a4a", () => this.resume()],
      ["🏠 Title screen", "#3a4a6a", () => this.showTitle()],
    ]);
  }
  private showTitle() {
    this.state = "title";
    this.ui.hud.style.display = "none";
    this.ui.dialog.style.display = "none";
    this.ui.harp.style.display = "none";
    const s = this.save;
    const start = () => {
      this.hp = s.maxHp;
      this.loadWorld(VILLAGE.clone().add(new THREE.Vector3(0, 0, 4)));
      this.camYaw = 0;
      this.resume();
      this.ui.help.style.opacity = "1";
      setTimeout(() => (this.ui.help.style.opacity = "0"), 14000);
      if (!s.started) { s.started = true; this.store(); this.say(["☀️ A sunny morning in Willowbrook village...", "Arlo, Grandma Wren wants to see you! Walk to her (purple robe) and press E."]); }
    };
    const buttons: [string, string, () => void, boolean?][] = [[s.started ? "▶ Continue" : "▶ New adventure", "#2a8a4a", start]];
    if (s.started) buttons.push(["🔁 Start over", "#8a3a3a", () => { if (confirm("Start a brand new adventure? Your progress will be erased.")) { localStorage.removeItem(SAVE_KEY); this.save = loadSave(); this.updateGear(); this.showTitle(); } }]);
    buttons.push(["⬅ All games", "#3a4a6a", () => { location.search = ""; }]);
    this.menu(`<div style="font-size:min(10vw,64px)">🪕 Song of the Sky Harp</div><div style="font-size:21px;font-weight:600">The adventure of Arlo. Learn magic harp songs, explore 6 dungeons and save the kingdom!${s.started ? `<br>💎 ${this.shards()}/6 Sky Shards` : ""}</div>`, buttons);
  }
  private showShop() {
    const s = this.save;
    const items: [string, number, () => void | boolean, boolean][] = [
      ["❤️ Fill up your hearts", 10, () => { this.hp = s.maxHp; }, this.hp >= s.maxHp],
      ["🏹 10 arrows", 15, () => { s.arrows = Math.min(this.maxArrows(), s.arrows + 10); }, !this.has("bow")],
      ["💣 5 bombs", 25, () => { s.bombs = Math.min(10, s.bombs + 5); }, !this.has("bombs")],
      ["🎼 Song of Fortune sheet music", 40, () => { this.resume(); this.teach("fortune"); return true; }, s.songs.includes("fortune") || !s.songs.length],
      ["💗 Heart Container (+1 heart)", 150, () => { s.maxHp += 2; this.hp = s.maxHp; s.heartBought = true; }, s.heartBought],
    ];
    this.state = "menu";
    this.menu(`<div style="font-size:44px">🛒 Mr. Bramble's Shop</div><div style="font-size:22px">🪙 ${s.coins} coins</div>`, [
      ...items.map(([label, cost, buy, off]): [string, string, () => void, boolean] => [`${label} · 🪙 ${cost}`, "#a87a1a", () => { if (s.coins < cost) return; s.coins -= cost; const closed = buy() === true; this.store(); this.beep(1000, 1500, 0.1, 0.05); if (!closed) this.showShop(); }, off || s.coins < cost]),
      ["⬅ Leave", "#3a4a6a", () => this.resume()],
    ]);
  }
  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
