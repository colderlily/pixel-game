// Pizza Rush: run your own pizza restaurant! Customers walk in, sit down and order. Make the pizza
// (dough, sauce, cheese, toppings), bake it in the oven, serve it, and pick up the coins they leave.
// Spend your money on more tables, faster ovens, new toppings and decorations.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";

// --- Game data ------------------------------------------------------------------------------
type Top = "pep" | "mush" | "pine" | "olive" | "pepper";
interface TopDef { id: Top; name: string; emoji: string; color: number; cost: number }
const TOPS: TopDef[] = [
  { id: "pep", name: "Pepperoni", emoji: "🍖", color: 0xb8322a, cost: 0 },
  { id: "mush", name: "Mushrooms", emoji: "🍄", color: 0xeee4d0, cost: 40 },
  { id: "pine", name: "Pineapple", emoji: "🍍", color: 0xffd23a, cost: 80 },
  { id: "olive", name: "Olives", emoji: "🫒", color: 0x2a2a2a, cost: 120 },
  { id: "pepper", name: "Green Peppers", emoji: "🫑", color: 0x3aa83a, cost: 160 },
];
const topDef = (id: Top) => TOPS.find((t) => t.id === id)!;

const DAY_LEN = 150; // seconds the restaurant is open each day
const BAKE = [8, 6, 4.5, 3]; // seconds to bake, by oven level
const BURN_AFTER = 9; // seconds after it's ready before it burns
const SPEED = [5.2, 6.4, 7.6]; // walking speed, by shoes level
const TABLE_SPOTS: [number, number][] = [[-2, 0.8], [2.5, 0.8], [-6.5, 0.8], [-2, 4.6], [2.5, 4.6], [-6.5, 4.6]];
const DOOR = new THREE.Vector3(11.5, 0, 2.7);
const AISLE_Z = 2.7;
const SAVE_KEY = "pizza-rush-save";

interface Save {
  money: number; day: number; served: number; best: number;
  tables: number; oven: number; oven2: boolean; shoes: number; juke: boolean; decor: number; sign: boolean; tops: Top[];
}
const freshSave = (): Save => ({ money: 0, day: 1, served: 0, best: 0, tables: 2, oven: 0, oven2: false, shoes: 0, juke: false, decor: 0, sign: false, tops: ["pep"] });

interface Pizza { sauce: boolean; cheese: boolean; tops: Top[]; cook: number; mesh: THREE.Group }
interface Oven { x: number; g: THREE.Group; slot: Pizza | null; fire: THREE.Mesh; barBg: THREE.Sprite; bar: THREE.Sprite; dinged: boolean; smokeT: number }
interface Table { i: number; pos: THREE.Vector3; g: THREE.Group; cust: Customer | null; coins: number; coinG: THREE.Group; plate: THREE.Group | null }
interface Customer {
  g: THREE.Group; body: THREE.Group; legs: THREE.Object3D[]; state: "in" | "wait" | "eat" | "out"; path: THREE.Vector3[]; table: Table; tops: Top[];
  patience: number; max: number; eat: number; bubble: THREE.Sprite; barBg: THREE.Sprite; bar: THREE.Sprite; walk: number;
}
type Kind = "dough" | "sauce" | "cheese" | "top" | "oven" | "trash";
interface Station { kind: Kind; x: number; z: number; top?: TopDef; oven?: Oven; lock?: THREE.Sprite }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

// --- Little 3D helpers ------------------------------------------------------------------------
function textSprite(text: string, w = 256, h = 128, bubble = true, font = 70): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  if (bubble) {
    g.fillStyle = "#fff";
    g.strokeStyle = "#2a2f3a";
    g.lineWidth = 8;
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, 30);
    g.fill();
    g.stroke();
  }
  g.font = `bold ${font}px 'Trebuchet MS', system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#2a2f3a";
  g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  s.renderOrder = 10;
  s.scale.set(w / 128, h / 128, 1);
  return s;
}
function barSprite(color: number): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false }));
  s.renderOrder = 11;
  return s;
}
function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, parent: THREE.Object3D, ink = false): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = ink ? inked(geo, toon(color), 1.04) : new THREE.Mesh(geo, toon(color));
  m.castShadow = m.receiveShadow = true;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

const DOUGH_GEO = new THREE.CylinderGeometry(0.55, 0.55, 0.09, 24);
const SAUCE_GEO = new THREE.CylinderGeometry(0.47, 0.47, 0.03, 24);
const CHEESE_GEO = new THREE.CylinderGeometry(0.42, 0.44, 0.03, 20);
const TOP_GEO: Record<Top, THREE.BufferGeometry> = {
  pep: new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10),
  mush: new THREE.SphereGeometry(0.075, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
  pine: new THREE.BoxGeometry(0.11, 0.05, 0.11),
  olive: new THREE.TorusGeometry(0.05, 0.024, 6, 10),
  pepper: new THREE.TorusGeometry(0.075, 0.025, 6, 10),
};
const COIN_GEO = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12);

function stage(p: Pizza, bt: number): 0 | 1 | 2 {
  return p.cook >= bt + BURN_AFTER ? 2 : p.cook >= bt ? 1 : 0;
}
function buildPizza(p: Pizza, bt: number): THREE.Group {
  const st = stage(p, bt);
  const g = new THREE.Group();
  const dough = new THREE.Mesh(DOUGH_GEO, toon([0xf3dca6, 0xdc9c4c, 0x3a2a20][st]));
  dough.castShadow = true;
  g.add(dough);
  if (p.sauce) {
    const s = new THREE.Mesh(SAUCE_GEO, toon([0xd8342a, 0xb82a20, 0x2a1a14][st]));
    s.position.y = 0.055;
    g.add(s);
  }
  if (p.cheese) {
    const c = new THREE.Mesh(CHEESE_GEO, toon([0xfff0a0, 0xffc63a, 0x3a3020][st]));
    c.position.y = 0.075;
    g.add(c);
  }
  p.tops.forEach((id, ti) => {
    for (let k = 0; k < 5; k++) {
      const a = k * ((Math.PI * 2) / 5) + ti * 0.6, r = k === 4 ? 0.06 : 0.27;
      const m = new THREE.Mesh(TOP_GEO[id], toon(st === 2 ? 0x1a1410 : topDef(id).color));
      m.position.set(Math.cos(a) * r + (k === 4 ? ti * 0.08 : 0), 0.1, Math.sin(a) * r);
      if (id === "olive" || id === "pepper") m.rotation.x = Math.PI / 2;
      if (id === "pine") m.rotation.y = a;
      g.add(m);
    }
  });
  return g;
}

interface PersonRig { root: THREE.Group; body: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[] }
function buildPerson(shirt: number, skin: number, hair: number, chef: boolean): PersonRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const legs: THREE.Object3D[] = [];
  for (const sx of [-0.15, 0.15]) {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.55, 0);
    box(0.2, 0.55, 0.22, chef ? 0x3a3a4a : 0x3a4a7a, 0, -0.27, 0, leg, true);
    body.add(leg);
    legs.push(leg);
  }
  const torso = inked(new THREE.CylinderGeometry(0.3, 0.34, 0.65, 12), toon(shirt), 1.05);
  torso.position.y = 0.88;
  body.add(torso);
  if (chef) {
    const apron = box(0.42, 0.5, 0.05, 0xffffff, 0, 0.82, 0.31, body);
    apron.castShadow = false;
  }
  const arms: THREE.Object3D[] = [];
  for (const sx of [-0.38, 0.38]) {
    const arm = new THREE.Group();
    arm.position.set(sx, 1.12, 0);
    box(0.15, 0.5, 0.17, shirt, 0, -0.22, 0, arm, true);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), toon(skin));
    hand.position.y = -0.5;
    arm.add(hand);
    body.add(arm);
    arms.push(arm);
  }
  const head = inked(new THREE.SphereGeometry(0.3, 16, 12), toon(skin), 1.05);
  head.position.y = 1.5;
  body.add(head);
  for (const sx of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glow(0x1a1a22));
    eye.position.set(sx, 1.54, 0.27);
    body.add(eye);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 4, 10, Math.PI), glow(0x6a2a2a));
  smile.position.set(0, 1.43, 0.28);
  smile.rotation.z = Math.PI;
  body.add(smile);
  if (chef) {
    const band = inked(new THREE.CylinderGeometry(0.27, 0.27, 0.22, 14), toon(0xffffff), 1.05);
    band.position.y = 1.8;
    body.add(band);
    const puff = inked(new THREE.SphereGeometry(0.33, 14, 10), toon(0xffffff), 1.04);
    puff.position.y = 2.02;
    puff.scale.y = 0.75;
    body.add(puff);
    const stache = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.03, 5, 10, Math.PI), glow(0x3a2418));
    stache.position.set(0, 1.47, 0.29);
    body.add(stache);
  } else {
    const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(hair));
    hairM.position.y = 1.55;
    hairM.rotation.x = -0.25;
    body.add(hairM);
  }
  return { root, body, legs, arms };
}

// --- The game -------------------------------------------------------------------------------
export class PizzaGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  private save: Save;
  private mode: "title" | "play" | "menu" = "title";
  private paused = false;
  private last = performance.now();
  private keys = new Set<string>();
  private audio: AudioContext | null = null;

  // The chef.
  private chef: PersonRig;
  private pos = new THREE.Vector3(0, 0, -3.5);
  private facing = 0;
  private walkT = 0;
  private held: Pizza | null = null;

  // The restaurant.
  private stations: Station[] = [];
  private ovens: Oven[] = [];
  private tables: Table[] = [];
  private customers: Customer[] = [];
  private decor: THREE.Object3D[][] = [[], []];
  private jukebox = new THREE.Group();
  private bigSign = new THREE.Group();
  private notes: THREE.Sprite[] = [];

  // The day.
  private time = DAY_LEN;
  private spawnT = 2;
  private closingSaid = false;
  private stats = { served: 0, angry: 0, earned: 0 };

  // Screen stuff.
  private ui = {} as { hud: HTMLDivElement; hint: HTMLDivElement; toast: HTMLDivElement; menu: HTMLDivElement; fx: HTMLDivElement };
  private toastT = 0;
  private floats: { el: HTMLDivElement; at: THREE.Vector3; t: number }[] = [];

  constructor(host: HTMLElement) {
    this.save = this.loadSave();
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.background = new THREE.Color(0x2a1e18);

    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x8a6a4a, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(6, 16, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
    this.scene.add(sun);

    this.buildRoom();
    this.buildKitchen();
    this.buildTables();
    this.buildDecor();
    this.chef = buildPerson(0xffffff, 0xf2c8a0, 0x3a2418, true);
    this.scene.add(this.chef.root);
    this.refreshUpgrades();

    this.buildUi();
    this.bindKeys();
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.showTitle();
    requestAnimationFrame(() => this.frame());
  }

  // --- Saving ---
  private loadSave(): Save {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return { ...freshSave(), ...JSON.parse(raw) };
    } catch { /* a broken save just starts fresh */ }
    return freshSave();
  }
  private writeSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* ignore */ }
  }
  private get bakeTime() { return BAKE[this.save.oven]; }

  // --- Building the restaurant ---
  private floorTex(a: string, b: string, n: number, wood: boolean): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const s = 256 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = wood ? (y % 2 ? a : b) : (x + y) % 2 ? a : b;
      g.fillRect(x * s, y * s, s, s);
      if (wood) {
        g.fillStyle = "rgba(0,0,0,0.12)";
        g.fillRect(x * s + ((y * 37) % s), y * s, 3, s);
        g.fillRect(0, y * s, 256, 2);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  private buildRoom() {
    const s = this.scene;
    // Wooden dining floor and checkered kitchen tiles.
    const wood = new THREE.Mesh(new THREE.PlaneGeometry(21, 10.5), new THREE.MeshToonMaterial({ map: this.floorTex("#b07a48", "#c08a54", 8, true) }));
    wood.material.map!.repeat.set(3, 1.5);
    wood.rotation.x = -Math.PI / 2;
    wood.position.set(0, 0, 2.25);
    wood.receiveShadow = true;
    s.add(wood);
    const tiles = new THREE.Mesh(new THREE.PlaneGeometry(21, 4.5), new THREE.MeshToonMaterial({ map: this.floorTex("#f4f0e6", "#d8483a", 8, false) }));
    tiles.material.map!.repeat.set(5, 1.1);
    tiles.rotation.x = -Math.PI / 2;
    tiles.position.set(0, 0.001, -4.75);
    tiles.receiveShadow = true;
    s.add(tiles);
    // Walls.
    box(22, 4, 0.4, 0xf2d8b0, 0, 2, -7.2, s);
    box(22, 1.2, 0.42, 0x8a4a2a, 0, 0.6, -7.18, s);
    box(0.4, 4, 14.4, 0xf2d8b0, -10.7, 2, 0, s);
    box(0.4, 4, 6.2, 0xf2d8b0, 10.7, 2, -3.9, s);
    box(0.4, 4, 4.4, 0xf2d8b0, 10.7, 2, 5, s);
    box(0.42, 1.2, 14.4, 0x8a4a2a, -10.68, 0.6, 0, s);
    // The front door, with a welcome mat.
    box(0.5, 0.3, 2.4, 0x6a3a1a, 10.7, 3.4, 2.7, s);
    const mat = box(1.6, 0.04, 2, 0x3a8a4a, 9.6, 0.02, 2.7, s);
    mat.castShadow = false;
    // Windows on the left wall.
    for (const z of [-1, 4]) {
      box(0.1, 1.5, 2.2, 0x9ad8ff, -10.48, 2.2, z, s);
      box(0.14, 0.12, 2.4, 0xffffff, -10.46, 2.2, z, s);
    }
    // Lamps hanging over the dining room.
    for (const [x, z] of TABLE_SPOTS.slice(0, 3)) {
      const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.35, 12, 1, true), toon(0xd8483a, { side: THREE.DoubleSide }));
      lamp.position.set(x, 3.6, z + 1.9);
      s.add(lamp);
    }
  }

  private buildKitchen() {
    const s = this.scene;
    // The long counter along the back wall.
    box(16.2, 1, 1.1, 0xe8e4dc, -2.1, 0.5, -6.1, s, true);
    box(16.4, 0.1, 1.2, 0x8a8a92, -2.1, 1.05, -6.1, s);
    const label = (txt: string, x: number, z = -6.1, y = 2.15) => {
      const l = textSprite(txt, 128, 128, true, 66);
      l.scale.set(0.8, 0.8, 1);
      l.position.set(x, y, z);
      s.add(l);
      return l;
    };
    // Dough: a stack of dough balls.
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(DOUGH_GEO, toon(0xf3dca6));
      d.position.set(-7.5, 1.15 + i * 0.1, -6.1);
      s.add(d);
    }
    label("🫓", -7.5);
    this.stations.push({ kind: "dough", x: -7.5, z: -6.1 });
    // Sauce pot.
    const pot = inked(new THREE.CylinderGeometry(0.4, 0.35, 0.45, 16), toon(0x8a8a92), 1.05);
    pot.position.set(-5.7, 1.32, -6.1);
    s.add(pot);
    const sauce = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 16), toon(0xd8342a));
    sauce.position.set(-5.7, 1.53, -6.1);
    s.add(sauce);
    label("🍅", -5.7);
    this.stations.push({ kind: "sauce", x: -5.7, z: -6.1 });
    // Cheese bowl.
    const bowl = inked(new THREE.CylinderGeometry(0.45, 0.3, 0.3, 16), toon(0x3a8ad8), 1.05);
    bowl.position.set(-3.9, 1.25, -6.1);
    s.add(bowl);
    const cheese = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xfff0a0));
    cheese.position.set(-3.9, 1.32, -6.1);
    s.add(cheese);
    label("🧀", -3.9);
    this.stations.push({ kind: "cheese", x: -3.9, z: -6.1 });
    // Topping bins.
    TOPS.forEach((t, i) => {
      const x = -2.1 + i * 1.3;
      box(1, 0.3, 0.8, 0x6a6a72, x, 1.25, -6.1, s, true);
      for (let k = 0; k < 7; k++) {
        const m = new THREE.Mesh(TOP_GEO[t.id], toon(t.color));
        m.position.set(x + rand(-0.35, 0.35), 1.42, -6.1 + rand(-0.28, 0.28));
        if (t.id === "olive" || t.id === "pepper") m.rotation.x = Math.PI / 2;
        s.add(m);
      }
      label(t.emoji, x);
      const lock = textSprite("🔒", 128, 128, false, 70);
      lock.scale.set(0.7, 0.7, 1);
      lock.position.set(x, 1.7, -5.9);
      s.add(lock);
      this.stations.push({ kind: "top", x, z: -6.1, top: t, lock });
    });
    // Two brick ovens (you start with one).
    for (const x of [6.9, 8.95]) {
      const g = new THREE.Group();
      g.position.set(x, 0, -6.2);
      box(1.85, 1.1, 1.4, 0xa84a32, 0, 0.55, 0, g, true);
      const dome = inked(new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xb8563a), 1.03);
      dome.position.y = 1.1;
      dome.scale.set(1, 0.9, 0.78);
      g.add(dome);
      box(0.3, 0.9, 0.3, 0x7a7a82, 0.4, 2.1, -0.2, g);
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16, 0, Math.PI), glow(0x1a0a08));
      mouth.position.set(0, 1.12, 0.72);
      g.add(mouth);
      const fire = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glow(0xff8a2a, 0.9));
      fire.position.set(0, 1.2, 0.35);
      g.add(fire);
      const barBg = barSprite(0x2a2f3a);
      barBg.scale.set(1.3, 0.18, 1);
      barBg.position.set(0, 2.75, 0.5);
      g.add(barBg);
      const bar = barSprite(0xffb020);
      bar.center.set(0, 0.5);
      bar.scale.set(0.01, 0.12, 1);
      bar.position.set(-0.62, 2.75, 0.5);
      g.add(bar);
      barBg.visible = bar.visible = false;
      s.add(g);
      const oven: Oven = { x, g, slot: null, fire, barBg, bar, dinged: false, smokeT: 0 };
      this.ovens.push(oven);
      this.stations.push({ kind: "oven", x, z: -6.1, oven });
    }
    label("🔥", 6.9, -6.1, 3.1);
    // Trash can.
    const can = inked(new THREE.CylinderGeometry(0.38, 0.32, 0.9, 14), toon(0x6a8a72), 1.05);
    can.position.set(-9.9, 0.45, -3.6);
    s.add(can);
    label("🗑️", -9.9, -3.6, 1.6);
    this.stations.push({ kind: "trash", x: -9.9, z: -3.6 });
  }

  private buildTables() {
    TABLE_SPOTS.forEach(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const top = inked(new THREE.CylinderGeometry(1, 1, 0.12, 20), toon(0xffffff), 1.03);
      top.position.y = 0.95;
      g.add(top);
      const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.01, 4), toon(0xd8483a));
      cloth.position.y = 1.02;
      cloth.rotation.y = Math.PI / 4;
      g.add(cloth);
      box(0.18, 0.9, 0.18, 0x6a3a1a, 0, 0.45, 0, g);
      // The customer's chair, behind the table so they face you.
      box(0.7, 0.1, 0.7, 0x8a4a2a, 0, 0.55, -1.15, g, true);
      box(0.7, 0.8, 0.1, 0x8a4a2a, 0, 0.95, -1.5, g, true);
      const coinG = new THREE.Group();
      coinG.position.set(0.45, 1.02, 0.25);
      g.add(coinG);
      this.scene.add(g);
      this.tables.push({ i, pos: new THREE.Vector3(x, 0, z), g, cust: null, coins: 0, coinG, plate: null });
    });
  }

  private buildDecor() {
    const s = this.scene;
    // Level 1: potted plants in the corners.
    for (const [x, z] of [[-9.9, 6.4], [9.9, 6.4], [-9.9, -1.9], [9.9, -0.2]]) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const pot = inked(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 12), toon(0xc8603a), 1.05);
      pot.position.y = 0.3;
      g.add(pot);
      for (let k = 0; k < 5; k++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), toon(0x3aa84a));
        leaf.position.set(Math.cos(k * 1.3) * 0.22, 0.85 + (k % 2) * 0.3, Math.sin(k * 1.3) * 0.22);
        g.add(leaf);
      }
      s.add(g);
      this.decor[0].push(g);
    }
    // Level 2: party lights along the walls and a big rug.
    const bulbs = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), glow([0xff4a4a, 0xffd23a, 0x4ad84a, 0x4a9aff][i % 4]));
      b.position.set(-10.45, 3.4 - Math.abs(Math.sin(i * 0.6)) * 0.3, -6.5 + i * 0.5);
      bulbs.add(b);
      const b2 = b.clone();
      b2.position.x = 10.45;
      if (Math.abs(b2.position.z - 2.7) > 1.3) bulbs.add(b2);
    }
    s.add(bulbs);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.4), toon(0x7a3ad8));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(1.5, 0.01, AISLE_Z);
    rug.receiveShadow = true;
    s.add(rug);
    this.decor[1].push(bulbs, rug);
    // Jukebox: customers wait longer when there's music.
    const jb = this.jukebox;
    jb.position.set(-9.9, 0, 2.7);
    jb.rotation.y = Math.PI / 2;
    box(1.1, 1.6, 0.7, 0xd83a8a, 0, 0.8, 0, jb, true);
    const top = inked(new THREE.CylinderGeometry(0.55, 0.55, 0.7, 16, 1, false, 0, Math.PI), toon(0xffd23a), 1.04);
    top.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    top.position.y = 1.6;
    jb.add(top);
    box(0.7, 0.5, 0.05, 0x4ad8ff, 0, 1.1, 0.36, jb);
    s.add(jb);
    for (let i = 0; i < 3; i++) {
      const n = textSprite(pick(["🎵", "🎶"]), 128, 128, false, 80);
      n.scale.set(0.5, 0.5, 1);
      s.add(n);
      this.notes.push(n);
    }
    // Big glowing sign: more customers come in.
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#2a1e18";
    g.beginPath();
    g.roundRect(4, 4, 504, 120, 30);
    g.fill();
    g.strokeStyle = "#ffd23a";
    g.lineWidth = 8;
    g.stroke();
    g.font = "bold 76px 'Trebuchet MS', system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ff6a4a";
    g.fillText("🍕 PIZZA RUSH 🍕", 256, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: tex }));
    sign.position.set(-2, 3.2, -6.98);
    this.bigSign.add(sign);
    s.add(this.bigSign);
  }

  /** Show or hide everything the shop upgrades change. */
  private refreshUpgrades() {
    const sv = this.save;
    this.tables.forEach((t) => (t.g.visible = t.i < sv.tables));
    this.ovens[1].g.visible = sv.oven2;
    this.decor.forEach((list, lvl) => list.forEach((o) => (o.visible = sv.decor > lvl)));
    this.jukebox.visible = sv.juke;
    this.notes.forEach((n) => (n.visible = sv.juke));
    this.bigSign.visible = sv.sign;
    for (const st of this.stations) if (st.lock) st.lock.visible = !sv.tops.includes(st.top!.id);
  }

  // --- Screen ---
  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", ...style });
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }
  private buildUi() {
    const shadow = "0 2px 4px rgba(0,0,0,0.6)";
    this.ui.fx = this.div({ position: "fixed", inset: "0", pointerEvents: "none", overflow: "hidden" });
    this.ui.hud = this.div({ position: "fixed", left: "14px", top: "12px", fontSize: "22px", fontWeight: "900", textShadow: shadow, background: "rgba(0,0,0,0.35)", padding: "10px 16px", borderRadius: "14px", lineHeight: "1.5" });
    this.ui.hint = this.div({ position: "fixed", left: "50%", bottom: "22px", transform: "translateX(-50%)", fontSize: "22px", fontWeight: "900", textShadow: shadow, background: "rgba(0,0,0,0.45)", padding: "10px 20px", borderRadius: "14px", textAlign: "center" });
    this.ui.toast = this.div({ position: "fixed", left: "50%", top: "16px", transform: "translateX(-50%)", fontSize: "26px", fontWeight: "900", textShadow: shadow, background: "rgba(216,72,58,0.9)", padding: "10px 22px", borderRadius: "16px", border: "3px solid #fff", display: "none", textAlign: "center" });
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "center", background: "rgba(30,15,10,0.6)", flexDirection: "column", gap: "16px" });
  }
  private toast(msg: string, color = "rgba(216,72,58,0.9)") {
    this.ui.toast.innerHTML = msg;
    this.ui.toast.style.background = color;
    this.ui.toast.style.display = "block";
    this.toastT = 2.6;
  }
  private float(text: string, at: THREE.Vector3, color = "#ffd23a") {
    const el = this.div({ position: "absolute", fontSize: "30px", fontWeight: "900", color, textShadow: "0 2px 4px rgba(0,0,0,0.8)", transform: "translate(-50%,-50%)" }, this.ui.fx, text);
    this.floats.push({ el, at: at.clone(), t: 1.3 });
  }
  private button(label: string, color: string, parent: HTMLElement, onClick: () => void, disabled = false): HTMLButtonElement {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, {
      fontFamily: "inherit", fontSize: "22px", fontWeight: "900", color: "#fff", background: disabled ? "#777" : color, border: "3px solid #fff",
      borderRadius: "14px", padding: "12px 22px", cursor: disabled ? "default" : "pointer", boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
    });
    b.onclick = () => { this.sound("click"); if (!disabled) onClick(); };
    parent.appendChild(b);
    return b;
  }
  private menu(): HTMLDivElement {
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.mode = this.mode === "play" ? "play" : "menu";
    return m;
  }
  private closeMenu() {
    this.ui.menu.style.display = "none";
  }

  private showTitle() {
    this.mode = "menu";
    const m = this.menu();
    this.div({ fontSize: "72px", fontWeight: "900", textShadow: "0 4px 0 #d8483a, 0 8px 14px rgba(0,0,0,0.5)" }, m, "🍕 Pizza Rush");
    this.div({ fontSize: "22px", maxWidth: "640px", textAlign: "center", lineHeight: "1.5", background: "rgba(0,0,0,0.35)", padding: "14px 20px", borderRadius: "16px" }, m,
      "You run your own pizza restaurant! Customers come in, sit down and order.<br>" +
      "🫓 Grab dough → 🍅 sauce → 🧀 cheese → toppings → 🔥 bake it → serve it!<br>" +
      "Pick up the 🪙 coins they leave and spend them in the shop.<br><br>" +
      "<b>WASD</b> or <b>arrows</b> walk · <b>E</b>, <b>Space</b> or <b>click</b> use · <b>B</b> shop · <b>P</b> pause");
    this.div({ fontSize: "22px", fontWeight: "900" }, m, `🪙 $${this.save.money} · 📅 Day ${this.save.day} · 🍕 ${this.save.served} pizzas served`);
    const row = this.div({ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }, m);
    this.button(`▶ Open the restaurant (Day ${this.save.day})`, "#3aa84a", row, () => this.startDay());
    this.button("🛒 Shop", "#d8a03a", row, () => this.showShop(() => this.showTitle()));
    this.button("⬅ All games", "#4a7ad8", row, () => (location.search = ""));
  }

  private showPause() {
    this.paused = true;
    const m = this.menu();
    this.div({ fontSize: "56px", fontWeight: "900" }, m, "⏸️ Paused");
    const row = this.div({ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }, m);
    this.button("▶ Keep cooking", "#3aa84a", row, () => this.resume());
    this.button("🛒 Shop", "#d8a03a", row, () => this.showShop(() => this.showPause()));
    this.button("🏠 Quit day", "#d8483a", row, () => { this.endDay(true); });
  }
  private resume() {
    this.paused = false;
    this.closeMenu();
    this.last = performance.now();
  }

  private showShop(back: () => void) {
    const wasPlaying = this.mode === "play";
    this.paused = true;
    const m = this.menu();
    this.div({ fontSize: "48px", fontWeight: "900" }, m, `🛒 Shop · 🪙 $${this.save.money}`);
    const grid = this.div({ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "12px", width: "min(980px, 94vw)", maxHeight: "62vh", overflowY: "auto", padding: "4px" }, m);
    const sv = this.save;
    const items: { emoji: string; name: string; desc: string; cost: number | null; buy: () => void }[] = [
      { emoji: "🪑", name: `More tables (${sv.tables}/6)`, desc: "More customers at once!", cost: sv.tables < 6 ? [0, 0, 50, 100, 160, 240][sv.tables] : null, buy: () => sv.tables++ },
      { emoji: "🔥", name: `Hotter oven (Lv ${sv.oven + 1}/4)`, desc: `Bakes in ${BAKE[Math.min(3, sv.oven + 1)]} seconds`, cost: sv.oven < 3 ? [60, 120, 200][sv.oven] : null, buy: () => sv.oven++ },
      { emoji: "🧱", name: "Second oven", desc: "Bake two pizzas at once!", cost: sv.oven2 ? null : 150, buy: () => (sv.oven2 = true) },
      { emoji: "👟", name: `Fast shoes (Lv ${sv.shoes + 1}/3)`, desc: "Walk faster", cost: sv.shoes < 2 ? [40, 90][sv.shoes] : null, buy: () => sv.shoes++ },
      { emoji: "🎵", name: "Jukebox", desc: "Music! Customers wait much longer", cost: sv.juke ? null : 100, buy: () => (sv.juke = true) },
      { emoji: "🪴", name: `Decorations (Lv ${sv.decor}/2)`, desc: "A nicer restaurant means bigger tips", cost: sv.decor < 2 ? [70, 150][sv.decor] : null, buy: () => sv.decor++ },
      { emoji: "🪧", name: "Big glowing sign", desc: "Customers come in faster", cost: sv.sign ? null : 120, buy: () => (sv.sign = true) },
      ...TOPS.filter((t) => t.cost > 0).map((t) => ({
        emoji: t.emoji, name: t.name, desc: "New topping! Pizzas with more toppings cost more", cost: sv.tops.includes(t.id) ? null : t.cost,
        buy: () => sv.tops.push(t.id),
      })),
    ];
    for (const it of items) {
      const can = it.cost !== null && sv.money >= it.cost;
      const card = this.div({ background: it.cost === null ? "rgba(58,168,74,0.85)" : "rgba(0,0,0,0.5)", border: "3px solid #fff", borderRadius: "16px", padding: "12px", textAlign: "center", cursor: can ? "pointer" : "default", opacity: it.cost !== null && !can ? "0.7" : "1" }, grid,
        `<div style="font-size:40px">${it.emoji}</div><div style="font-size:19px;font-weight:900">${it.name}</div><div style="font-size:15px;opacity:0.9">${it.desc}</div>` +
        `<div style="font-size:20px;font-weight:900;margin-top:6px">${it.cost === null ? "✅ Bought!" : `🪙 $${it.cost}`}</div>`);
      card.onclick = () => {
        if (it.cost === null) return;
        if (sv.money < it.cost) { this.sound("bad"); return; }
        sv.money -= it.cost;
        it.buy();
        this.sound("coin");
        this.writeSave();
        this.refreshUpgrades();
        this.showShop(back);
      };
    }
    this.button("✔ Done", "#3aa84a", m, () => { if (wasPlaying) this.mode = "play"; back(); });
  }

  // --- Days ---
  private startDay() {
    this.closeMenu();
    for (const c of this.customers) this.scene.remove(c.g);
    this.customers = [];
    for (const t of this.tables) {
      t.cust = null;
      t.coins = 0;
      t.coinG.clear();
      if (t.plate) this.scene.remove(t.plate);
      t.plate = null;
    }
    for (const o of this.ovens) {
      if (o.slot) o.g.remove(o.slot.mesh);
      o.slot = null;
    }
    if (this.held) this.chef.body.remove(this.held.mesh);
    this.held = null;
    this.pos.set(0, 0, -3.5);
    this.time = DAY_LEN;
    this.spawnT = 2;
    this.closingSaid = false;
    this.stats = { served: 0, angry: 0, earned: 0 };
    this.mode = "play";
    this.paused = false;
    this.last = performance.now();
    this.toast(`🍕 Day ${this.save.day}: the restaurant is open!`, "rgba(58,168,74,0.9)");
    this.sound("ding");
  }

  private endDay(quit = false) {
    // Grab any coins still lying on the tables.
    for (const t of this.tables) if (t.coins) this.collect(t, false);
    this.mode = "menu";
    this.paused = false;
    const st = this.stats;
    const total = st.served + st.angry;
    const stars = total === 0 ? 0 : Math.max(1, Math.round((st.served / total) * 5));
    if (!quit) this.save.day++;
    this.save.best = Math.max(this.save.best, st.earned);
    this.writeSave();
    const m = this.menu();
    this.div({ fontSize: "52px", fontWeight: "900" }, m, quit ? "🏠 You closed early" : `🌙 Day ${this.save.day - 1} is done!`);
    this.div({ fontSize: "46px" }, m, "⭐".repeat(stars) + "☆".repeat(5 - stars));
    this.div({ fontSize: "24px", textAlign: "center", lineHeight: "1.6", background: "rgba(0,0,0,0.35)", padding: "12px 22px", borderRadius: "16px" }, m,
      `😋 Happy customers: <b>${st.served}</b><br>😠 Customers who left: <b>${st.angry}</b><br>🪙 Money earned: <b>$${st.earned}</b><br>💰 Money in the bank: <b>$${this.save.money}</b>`);
    const row = this.div({ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }, m);
    const again = () => this.endScreenAgain(quit, stars);
    this.button("🛒 Shop", "#d8a03a", row, () => this.showShop(again));
    this.button(`▶ Start Day ${this.save.day}`, "#3aa84a", row, () => this.startDay());
    this.button("🏠 Title", "#4a7ad8", row, () => this.showTitle());
  }
  private endScreenAgain(quit: boolean, stars: number) {
    const m = this.menu();
    this.div({ fontSize: "46px" }, m, "⭐".repeat(stars) + "☆".repeat(5 - stars));
    this.div({ fontSize: "26px", fontWeight: "900" }, m, `${quit ? "Ready to try again?" : "Ready for the next day?"} 💰 $${this.save.money}`);
    const row = this.div({ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }, m);
    this.button("🛒 Shop", "#d8a03a", row, () => this.showShop(() => this.endScreenAgain(quit, stars)));
    this.button(`▶ Start Day ${this.save.day}`, "#3aa84a", row, () => this.startDay());
    this.button("🏠 Title", "#4a7ad8", row, () => this.showTitle());
  }

  // --- Customers ---
  private spawnCustomer() {
    const free = this.tables.filter((t) => t.g.visible && !t.cust && !t.coins);
    if (!free.length) return;
    const table = pick(free);
    const rig = buildPerson(
      pick([0x3a8ad8, 0x3aa84a, 0xd8483a, 0xa83ad8, 0xffa020, 0x3ad8c8, 0xff6aa8, 0x6a5a4a]),
      pick([0xf2c8a0, 0xe0a878, 0xb07a50, 0x7a4a30, 0xffd8b8]),
      pick([0x2a1a10, 0x6a3a1a, 0xe8c050, 0xb83a1a, 0x1a1a1a, 0x8a8a8a]), false);
    rig.root.position.copy(DOOR);
    this.scene.add(rig.root);
    const unlocked = this.save.tops;
    const most = Math.min(unlocked.length, 1 + Math.floor(this.save.day / 2), 3);
    const n = Math.floor(Math.random() * (most + 1));
    const tops = [...unlocked].sort(() => Math.random() - 0.5).slice(0, n);
    const seat = new THREE.Vector3(table.pos.x, 0, table.pos.z - 1.15);
    const max = Math.max(32, 50 - Math.min(this.save.day, 12) * 1.5) * (this.save.juke ? 1.4 : 1);
    const bubble = textSprite("🍕" + (tops.length ? tops.map((t) => topDef(t).emoji).join("") : "🧀"), 128 + tops.length * 70, 128);
    bubble.position.y = 2.65;
    bubble.scale.multiplyScalar(0.75);
    bubble.visible = false;
    rig.root.add(bubble);
    const barBg = barSprite(0x2a2f3a);
    barBg.scale.set(1.1, 0.16, 1);
    barBg.position.y = 2.1;
    const bar = barSprite(0x4ad84a);
    bar.center.set(0, 0.5);
    bar.scale.set(1.0, 0.1, 1);
    bar.position.set(-0.5, 2.1, 0);
    barBg.visible = bar.visible = false;
    rig.root.add(barBg, bar);
    const c: Customer = {
      g: rig.root, body: rig.body, legs: rig.legs, state: "in", table, tops, patience: max, max, eat: 0, bubble, barBg, bar, walk: 0,
      path: [new THREE.Vector3(table.pos.x + 1.4, 0, AISLE_Z), new THREE.Vector3(table.pos.x + 1.4, 0, seat.z), seat],
    };
    table.cust = c;
    this.customers.push(c);
    this.sound("bell");
  }

  private updateCustomers(dt: number) {
    for (const c of [...this.customers]) {
      if (c.state === "in" || c.state === "out") {
        const to = c.path[0];
        const d = to.clone().sub(c.g.position).setY(0);
        const step = 2.8 * dt;
        c.walk += dt * 9;
        c.legs.forEach((l, k) => (l.rotation.x = Math.sin(c.walk + k * Math.PI) * 0.6));
        if (d.length() <= step) {
          c.g.position.copy(to);
          c.path.shift();
          if (!c.path.length) {
            if (c.state === "in") {
              c.state = "wait";
              c.g.rotation.y = 0;
              c.legs.forEach((l) => (l.rotation.x = 0));
              c.bubble.visible = c.barBg.visible = c.bar.visible = true;
              this.sound("pop");
            } else {
              this.scene.remove(c.g);
              this.customers.splice(this.customers.indexOf(c), 1);
              if (c.table.cust === c) c.table.cust = null;
            }
          }
        } else {
          c.g.position.addScaledVector(d.normalize(), step);
          c.g.rotation.y = Math.atan2(d.x, d.z);
        }
      } else if (c.state === "wait") {
        c.patience -= dt;
        const f = Math.max(0, c.patience / c.max);
        c.bar.scale.x = f;
        c.bar.material.color.setHex(f > 0.5 ? 0x4ad84a : f > 0.25 ? 0xffc020 : 0xff3a3a);
        c.g.position.y = f < 0.25 ? Math.abs(Math.sin(performance.now() / 90)) * 0.08 : 0;
        if (c.patience <= 0) {
          this.stats.angry++;
          this.toast("😠 A customer got tired of waiting and left!");
          this.sound("bad");
          this.leave(c, "😠");
        }
      } else if (c.state === "eat") {
        c.eat -= dt;
        c.body.rotation.x = Math.sin(performance.now() / 120) * 0.05;
        if (c.eat <= 0) {
          const t = c.table;
          if (t.plate) this.scene.remove(t.plate);
          t.plate = null;
          this.leave(c, "😋");
        }
      }
    }
  }
  private leave(c: Customer, face: string) {
    c.state = "out";
    c.g.position.y = 0;
    c.barBg.visible = c.bar.visible = false;
    c.g.remove(c.bubble);
    c.bubble = textSprite(face, 128, 128);
    c.bubble.position.y = 2.6;
    c.bubble.scale.multiplyScalar(0.7);
    c.g.add(c.bubble);
    const seat = c.g.position.clone();
    c.path = [new THREE.Vector3(seat.x + 1.4, 0, seat.z), new THREE.Vector3(seat.x + 1.4, 0, AISLE_Z), DOOR.clone()];
    if (c.table.cust === c) c.table.cust = null;
  }

  private serve(t: Table) {
    const c = t.cust!;
    const p = this.held!;
    const st = stage(p, this.bakeTime);
    const same = p.tops.length === c.tops.length && c.tops.every((x) => p.tops.includes(x));
    let problem = "";
    if (!p.sauce) problem = "Where's the sauce? 🍅";
    else if (!p.cheese) problem = "Where's the cheese? 🧀";
    else if (!same) problem = "That's not what I ordered! 🤨";
    else if (st === 0) problem = "It's not cooked yet! Bake it in the oven 🔥";
    else if (st === 2) problem = "Eww, it's burnt! 🤢";
    if (problem) {
      this.toast(problem);
      this.sound("bad");
      return;
    }
    // Yum! Put the pizza on the table.
    this.chef.body.remove(p.mesh);
    this.held = null;
    const plate = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.6, 0.05, 20), toon(0xffffff));
    plate.add(dish);
    p.mesh.position.set(0, 0.06, 0);
    p.mesh.rotation.set(0, 0, 0);
    plate.add(p.mesh);
    plate.position.set(t.pos.x, 1.04, t.pos.z - 0.2);
    this.scene.add(plate);
    t.plate = plate;
    const frac = Math.max(0, c.patience / c.max);
    const price = 10 + 4 * c.tops.length;
    const tip = Math.round(frac * 8 * (1 + 0.35 * this.save.decor));
    t.coins = price + tip;
    c.state = "eat";
    c.eat = 3.5;
    c.barBg.visible = c.bar.visible = false;
    c.g.remove(c.bubble);
    c.bubble = textSprite("😋", 128, 128);
    c.bubble.position.y = 2.6;
    c.bubble.scale.multiplyScalar(0.7);
    c.g.add(c.bubble);
    this.stats.served++;
    this.save.served++;
    this.sound("yay");
    this.float(tip >= 6 ? "Perfect! ⭐" : tip >= 3 ? "Yummy!" : "Thanks!", t.pos.clone().setY(2.8), "#fff");
    // Coins appear on the table for you to pick up.
    const n = Math.min(8, Math.ceil(t.coins / 5));
    for (let i = 0; i < n; i++) {
      const coin = new THREE.Mesh(COIN_GEO, toon(0xffc020, { emissive: 0x6a4a00 }));
      coin.position.set((i % 2) * 0.2, Math.floor(i / 2) * 0.055, 0);
      t.coinG.add(coin);
    }
  }

  private collect(t: Table, fx = true) {
    const money = t.coins;
    this.save.money += money;
    this.stats.earned += money;
    t.coins = 0;
    t.coinG.clear();
    if (fx) {
      this.float(`+$${money}`, t.pos.clone().setY(1.8));
      this.sound("coin");
    }
    this.writeSave();
  }

  // --- Cooking ---
  private holdPizza(p: Pizza) {
    this.held = p;
    p.mesh.position.set(0, 1.05, 0.62);
    p.mesh.rotation.set(0, 0, 0);
    this.chef.body.add(p.mesh);
  }
  private remesh(p: Pizza) {
    const parent = p.mesh.parent;
    const at = p.mesh.position.clone();
    parent?.remove(p.mesh);
    p.mesh = buildPizza(p, this.bakeTime);
    p.mesh.position.copy(at);
    parent?.add(p.mesh);
  }

  /** What the chef can do right now, and what pressing E does. */
  private target(): { text: string; act?: () => void } | null {
    const h = this.held;
    const raw = h && stage(h, this.bakeTime) === 0;
    // Tables first: serving is the most important thing.
    for (const t of this.tables) {
      if (!t.g.visible || !t.cust || t.cust.state !== "wait") continue;
      if (Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) > 2.2) continue;
      const order = t.cust.tops.length ? t.cust.tops.map((x) => topDef(x).name).join(" + ") : "just cheese";
      if (h) return { text: `🍽️ <b>E</b>: Serve the pizza (they want: ${order})`, act: () => this.serve(t) };
      return { text: `They want: 🍕 ${order}` };
    }
    let best: Station | null = null, bd = 1.7;
    for (const st of this.stations) {
      if (st.oven && !st.oven.g.visible) continue;
      const d = Math.hypot(st.x - this.pos.x, (st.z + 1.1) - this.pos.z);
      if (d < bd) { bd = d; best = st; }
    }
    if (!best) return null;
    const st = best;
    switch (st.kind) {
      case "dough":
        if (h) return { text: "Your hands are full! 🗑️ Throw it away or serve it first" };
        return {
          text: "🫓 <b>E</b>: Grab pizza dough", act: () => {
            const p: Pizza = { sauce: false, cheese: false, tops: [], cook: 0, mesh: new THREE.Group() };
            p.mesh = buildPizza(p, this.bakeTime);
            this.holdPizza(p);
            this.sound("pop");
          },
        };
      case "sauce":
        if (!h) return { text: "🍅 Grab dough first!" };
        if (h.sauce) return { text: "🍅 It already has sauce" };
        if (!raw) return { text: "🍅 Too late, it's already baked!" };
        return { text: "🍅 <b>E</b>: Spread tomato sauce", act: () => { h.sauce = true; this.remesh(h); this.sound("squish"); } };
      case "cheese":
        if (!h) return { text: "🧀 Grab dough first!" };
        if (h.cheese) return { text: "🧀 It already has cheese" };
        if (!raw) return { text: "🧀 Too late, it's already baked!" };
        return { text: "🧀 <b>E</b>: Sprinkle cheese", act: () => { h.cheese = true; this.remesh(h); this.sound("squish"); } };
      case "top": {
        const t = st.top!;
        if (!this.save.tops.includes(t.id)) return { text: `🔒 ${t.emoji} ${t.name}: buy it in the shop (B) for $${t.cost}` };
        if (!h) return { text: `${t.emoji} Grab dough first!` };
        if (h.tops.includes(t.id)) return { text: `${t.emoji} It already has ${t.name.toLowerCase()}` };
        if (!raw) return { text: `${t.emoji} Too late, it's already baked!` };
        return { text: `${t.emoji} <b>E</b>: Add ${t.name.toLowerCase()}`, act: () => { h.tops.push(t.id); this.remesh(h); this.sound("pop"); } };
      }
      case "oven": {
        const o = st.oven!;
        if (o.slot) {
          if (h) return { text: "🔥 This oven is full!" };
          const s = stage(o.slot, this.bakeTime);
          const word = s === 0 ? "Take it out early (not cooked yet!)" : s === 1 ? "Take out the pizza. It's ready!" : "Take out the burnt pizza 😬";
          return { text: `🔥 <b>E</b>: ${word}`, act: () => this.takeFromOven(o) };
        }
        if (!h) return { text: "🔥 The oven is hot! Bring a pizza" };
        if (stage(h, this.bakeTime) > 0) return { text: "🔥 This pizza is already baked" };
        return { text: "🔥 <b>E</b>: Put the pizza in the oven", act: () => this.putInOven(o) };
      }
      case "trash":
        if (!h) return { text: "🗑️ Trash can" };
        return { text: "🗑️ <b>E</b>: Throw the pizza away", act: () => { this.chef.body.remove(h.mesh); this.held = null; this.sound("trash"); } };
    }
  }

  private putInOven(o: Oven) {
    const p = this.held!;
    this.chef.body.remove(p.mesh);
    this.held = null;
    o.slot = p;
    o.dinged = stage(p, this.bakeTime) > 0;
    p.mesh.position.set(0, 1.12, 0.45);
    p.mesh.scale.setScalar(0.75);
    o.g.add(p.mesh);
    o.barBg.visible = o.bar.visible = true;
    this.sound("whoosh");
  }
  private takeFromOven(o: Oven) {
    const p = o.slot!;
    o.g.remove(p.mesh);
    o.slot = null;
    o.barBg.visible = o.bar.visible = false;
    p.mesh.scale.setScalar(1);
    this.holdPizza(p);
    this.sound("pop");
  }

  private updateOvens(dt: number) {
    const bt = this.bakeTime;
    for (const o of this.ovens) {
      o.fire.scale.setScalar(0.85 + Math.sin(performance.now() / 80 + o.x) * 0.15);
      const p = o.slot;
      if (!p) continue;
      const before = stage(p, bt);
      p.cook += dt;
      const now = stage(p, bt);
      if (now !== before) this.remesh(p);
      if (now === 0) {
        o.bar.scale.x = (p.cook / bt) * 1.24;
        o.bar.material.color.setHex(0xffb020);
      } else if (now === 1) {
        const left = 1 - (p.cook - bt) / BURN_AFTER;
        o.bar.scale.x = Math.max(0.01, left * 1.24);
        o.bar.material.color.setHex(left > 0.35 ? 0x4ad84a : 0xff3a3a);
        if (!o.dinged) {
          o.dinged = true;
          this.sound("ding");
          this.float("Ready! 🍕", new THREE.Vector3(o.x, 3.2, -5.6), "#7aff7a");
        }
        if (left < 0.35) o.barBg.visible = Math.floor(performance.now() / 150) % 2 === 0;
      } else {
        o.barBg.visible = true;
        o.bar.scale.x = 1.24;
        o.bar.material.color.setHex(0x2a2a2a);
        if (before === 1) { this.sound("bad"); this.float("Burnt! 💨", new THREE.Vector3(o.x, 3.2, -5.6), "#ff7a7a"); }
        o.smokeT -= dt;
        if (o.smokeT <= 0) {
          o.smokeT = 0.35;
          this.puff(new THREE.Vector3(o.x, 1.8, -5.6));
        }
      }
    }
  }
  private puffs: { m: THREE.Mesh; t: number }[] = [];
  private puff(at: THREE.Vector3) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), glow(0x555555, 0.6));
    m.position.copy(at);
    this.scene.add(m);
    this.puffs.push({ m, t: 1.2 });
  }

  // --- Input ---
  private bindKeys() {
    window.addEventListener("keydown", (e) => {
      this.wakeAudio();
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (this.mode !== "play") return;
      if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
        if (this.paused) this.resume();
        else this.showPause();
        return;
      }
      if (this.paused) return;
      if (e.code === "KeyB" && !e.repeat) this.showShop(() => this.resume());
      if (["KeyE", "Space", "Enter"].includes(e.code) && !e.repeat) this.use();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    this.renderer.domElement.addEventListener("mousedown", () => {
      this.wakeAudio();
      if (this.mode === "play" && !this.paused) this.use();
    });
  }
  private use() {
    const t = this.target();
    t?.act?.();
  }

  // --- Sound ---
  private wakeAudio() {
    if (!this.audio) {
      try { this.audio = new AudioContext(); } catch { /* no sound */ }
    }
    if (this.audio?.state === "suspended") void this.audio.resume();
  }
  private beep(freq: number, to: number, dur: number, type: OscillatorType = "sine", vol = 0.12, delay = 0) {
    const a = this.audio;
    if (!a) return;
    const t0 = a.currentTime + delay;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur);
  }
  private sound(kind: string) {
    switch (kind) {
      case "click": this.beep(600, 500, 0.06, "square", 0.05); break;
      case "pop": this.beep(500, 900, 0.1, "sine", 0.15); break;
      case "squish": this.beep(300, 150, 0.15, "triangle", 0.15); break;
      case "whoosh": this.beep(200, 80, 0.3, "sawtooth", 0.06); break;
      case "trash": this.beep(180, 60, 0.25, "square", 0.08); break;
      case "ding": this.beep(1320, 1320, 0.5, "sine", 0.15); this.beep(1760, 1760, 0.6, "sine", 0.1, 0.12); break;
      case "bell": this.beep(1050, 1000, 0.3, "triangle", 0.12); this.beep(1400, 1350, 0.4, "triangle", 0.08, 0.1); break;
      case "coin": this.beep(990, 990, 0.08, "square", 0.08); this.beep(1320, 1320, 0.25, "square", 0.08, 0.08); break;
      case "yay": [523, 659, 784, 1046].forEach((f, i) => this.beep(f, f, 0.15, "triangle", 0.12, i * 0.08)); break;
      case "bad": this.beep(300, 120, 0.35, "sawtooth", 0.08); break;
    }
  }

  // --- Every frame ---
  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.mode === "play" && !this.paused) this.update(dt);
    else this.idle(dt);
    this.updateFx(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private idle(dt: number) {
    // Behind the menus the chef waves.
    this.chef.root.position.copy(this.pos);
    this.chef.arms[1].rotation.z = 2.6 + Math.sin(performance.now() / 200) * 0.3;
    this.chef.root.rotation.y += (0 - this.chef.root.rotation.y) * Math.min(1, dt * 5);
  }

  private update(dt: number) {
    // Walking.
    const k = this.keys;
    let mx = 0, mz = 0;
    if (k.has("KeyA") || k.has("ArrowLeft")) mx -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) mx += 1;
    if (k.has("KeyW") || k.has("ArrowUp")) mz -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) mz += 1;
    const moving = mx !== 0 || mz !== 0;
    if (moving) {
      const len = Math.hypot(mx, mz);
      const sp = SPEED[this.save.shoes];
      this.pos.x += (mx / len) * sp * dt;
      this.pos.z += (mz / len) * sp * dt;
      this.facing = Math.atan2(mx, mz);
      this.walkT += dt * 11;
    }
    this.pos.x = Math.max(-10.1, Math.min(10.1, this.pos.x));
    this.pos.z = Math.max(-5.15, Math.min(6.6, this.pos.z));
    for (const t of this.tables) {
      if (!t.g.visible) continue;
      // Push the chef out of the table and its chair.
      for (const [cx, cz, r] of [[t.pos.x, t.pos.z, 1.35], [t.pos.x, t.pos.z - 1.3, 0.8]]) {
        const dx = this.pos.x - cx, dz = this.pos.z - cz, d = Math.hypot(dx, dz);
        if (d < r && d > 0.0001) { this.pos.x = cx + (dx / d) * r; this.pos.z = cz + (dz / d) * r; }
      }
    }
    for (const [cx, cz, r] of [[-9.9, -3.6, 0.8], [-9.9, 2.7, this.save.juke ? 1 : 0]]) {
      const dx = this.pos.x - cx, dz = this.pos.z - cz, d = Math.hypot(dx, dz);
      if (d < r && d > 0.0001) { this.pos.x = cx + (dx / d) * r; this.pos.z = cz + (dz / d) * r; }
    }
    const c = this.chef;
    c.root.position.copy(this.pos);
    let dr = this.facing - c.root.rotation.y;
    while (dr > Math.PI) dr -= Math.PI * 2;
    while (dr < -Math.PI) dr += Math.PI * 2;
    c.root.rotation.y += dr * Math.min(1, dt * 14);
    const swing = moving ? Math.sin(this.walkT) * 0.7 : 0;
    c.legs[0].rotation.x = swing;
    c.legs[1].rotation.x = -swing;
    c.body.position.y = moving ? Math.abs(Math.sin(this.walkT)) * 0.06 : 0;
    for (const arm of c.arms) {
      arm.rotation.z = 0;
      arm.rotation.x = this.held ? -1.3 : -swing * 0.6;
    }
    if (!this.held) c.arms[1].rotation.x = swing * 0.6;

    // Pick up coins just by walking near them.
    for (const t of this.tables) if (t.coins && Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) < 2.3) this.collect(t);
    for (const t of this.tables) t.coinG.rotation.y += dt * 2;

    // The clock and new customers.
    this.time -= dt;
    if (this.time > 0) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnCustomer();
        const every = Math.max(5, 12 - this.save.day * 0.6) * (this.save.sign ? 0.7 : 1);
        this.spawnT = every * rand(0.8, 1.2);
      }
    } else {
      if (!this.closingSaid) {
        this.closingSaid = true;
        this.toast("🌙 Closing time! Finish the last orders.", "rgba(74,122,216,0.9)");
      }
      if (!this.customers.length) this.endDay();
    }
    this.updateCustomers(dt);
    this.updateOvens(dt);

    // Music notes float up from the jukebox.
    this.notes.forEach((n, i) => {
      const t = (performance.now() / 1600 + i / 3) % 1;
      n.position.set(-9.6 + Math.sin(t * 6 + i) * 0.3, 2.2 + t * 1.6, 2.7 + (i - 1) * 0.35);
      n.material.opacity = 1 - t;
    });

    // Screen.
    const tgt = this.target();
    this.ui.hint.innerHTML = tgt ? tgt.text : this.held ? this.heldText() : "Walk to a station and press <b>E</b>";
    const left = Math.max(0, Math.ceil(this.time));
    const clock = left > 0 ? `⏰ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "🌙 Closing time";
    this.ui.hud.innerHTML = `🪙 $${this.save.money}<br>📅 Day ${this.save.day} · ${clock}<br>😋 ${this.stats.served} &nbsp; 😠 ${this.stats.angry}` +
      `<br><small style="font-weight:normal">🛒 <b>B</b> shop · ⏸️ <b>P</b> pause</small>`;
    this.ui.hud.style.display = this.ui.hint.style.display = "block";
  }

  private heldText(): string {
    const h = this.held!;
    const st = stage(h, this.bakeTime);
    const parts = [h.sauce ? "🍅" : "", h.cheese ? "🧀" : "", ...h.tops.map((t) => topDef(t).emoji)].join("");
    return `Holding: 🍕${parts} ${["(raw: bake it! 🔥)", "(baked: serve it! 🍽️)", "(burnt 🗑️)"][st]}`;
  }

  private updateFx(dt: number) {
    if (this.mode !== "play") this.ui.hud.style.display = this.ui.hint.style.display = "none";
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.ui.toast.style.display = "none";
    }
    const w = window.innerWidth, h = window.innerHeight;
    for (const f of [...this.floats]) {
      f.t -= dt;
      f.at.y += dt * 1.2;
      const p = f.at.clone().project(this.camera);
      f.el.style.left = `${(p.x * 0.5 + 0.5) * w}px`;
      f.el.style.top = `${(-p.y * 0.5 + 0.5) * h}px`;
      f.el.style.opacity = String(Math.min(1, f.t * 2));
      if (f.t <= 0) {
        f.el.remove();
        this.floats.splice(this.floats.indexOf(f), 1);
      }
    }
    for (const p of [...this.puffs]) {
      p.t -= dt;
      p.m.position.y += dt * 1.5;
      p.m.scale.setScalar(1 + (1.2 - p.t) * 1.5);
      (p.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.t / 2);
      if (p.t <= 0) {
        this.scene.remove(p.m);
        this.puffs.splice(this.puffs.indexOf(p), 1);
      }
    }
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Narrow screens move the camera back so the whole restaurant still fits.
    const back = Math.max(1, 1.55 / this.camera.aspect);
    this.camera.position.set(0, 16 * back, 13 * back);
    this.camera.lookAt(0, 0, 0.2);
    this.camera.updateProjectionMatrix();
  }
}
