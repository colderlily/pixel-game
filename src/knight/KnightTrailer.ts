// Knight Quest: the trailer. A one-minute 3D movie: a brave knight storms a dark castle,
// fights through a dungeon, finds treasure and battles the giant Shadow King.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";

const LENGTH = 68;
const WORDS: { at: number; end: number; text: string; big?: boolean }[] = [
  { at: 1, end: 5.5, text: "A kingdom lost in darkness..." },
  { at: 6.5, end: 11.5, text: "One brave knight rises." },
  { at: 12.5, end: 16.5, text: "Storm the castle.", big: true },
  { at: 20.5, end: 25, text: "Battle through dungeons.", big: true },
  { at: 28.5, end: 33.5, text: "Find legendary treasure." },
  { at: 36.5, end: 39.5, text: "Face the Shadow King!", big: true },
  { at: 49.9, end: 51, text: "FINAL STRIKE!", big: true },
  { at: 55, end: 59.5, text: "Bring back the light." },
];
const CUTS = [6, 12, 20, 28, 36, 54, 60];
/** Comic hit words that pop up on screen. */
const POPS: { at: number; text: string; color: string }[] = [
  { at: 43.6, text: "CLANG!", color: "#8ae8ff" }, { at: 44.1, text: "CLANG!", color: "#8ae8ff" }, { at: 44.6, text: "CLANG!", color: "#8ae8ff" },
  { at: 45.85, text: "POW!", color: "#ffd23a" }, { at: 46.45, text: "WHAM!", color: "#ffd23a" }, { at: 47.05, text: "BAM!", color: "#ffd23a" },
  { at: 48.65, text: "SPIN ATTACK!", color: "#ffffff" }, { at: 51.05, text: "KA-BOOM!", color: "#ff8a3a" },
];
// Where each set is built.
const HILL = new THREE.Vector3(0, 0, 0);
const CASTLE = new THREE.Vector3(0, 0, -160);
const DUNGEON = new THREE.Vector3(400, 0, 0);
const VAULT = new THREE.Vector3(400, 0, 300);
const ARENA = new THREE.Vector3(800, 0, 0);

const smooth = (a: number, b: number, t: number) => { const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
let seed = 5;
const rnd = (a: number, b: number) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

interface Rig { root: THREE.Group; body: THREE.Group; armR: THREE.Group; armL: THREE.Group; legs: THREE.Group[]; cape: THREE.Mesh; eyes: THREE.Mesh[]; swoosh: THREE.Mesh }
function buildKnight(dark: boolean): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const steel = new THREE.MeshStandardMaterial({ color: dark ? 0x2a2438 : 0xc8d0dc, metalness: 0.8, roughness: 0.3 });
  const trim = new THREE.MeshStandardMaterial({ color: dark ? 0x8a1a2a : 0xe8b830, metalness: 0.7, roughness: 0.35 });
  const cloth = toon(dark ? 0x3a0a1a : 0x2a5ad8);
  put(new THREE.BoxGeometry(0.72, 0.85, 0.42), steel, 0, 1.32, 0, body);
  put(new THREE.BoxGeometry(0.4, 0.4, 0.05), cloth, 0, 1.35, 0.22, body);
  put(new THREE.BoxGeometry(0.76, 0.12, 0.46), trim, 0, 0.92, 0, body);
  put(new THREE.BoxGeometry(0.5, 0.5, 0.5), steel, 0, 1.98, 0, body);
  put(new THREE.BoxGeometry(0.42, 0.06, 0.04), glow(0x111111), 0, 2.0, 0.26, body);
  const eyes: THREE.Mesh[] = [];
  for (const x of [-0.1, 0.1]) eyes.push(put(new THREE.BoxGeometry(0.08, 0.04, 0.02), glow(dark ? 0xff2a2a : 0x8ae8ff), x, 2.0, 0.27, body));
  if (dark) for (const x of [-0.22, 0.22]) put(new THREE.ConeGeometry(0.07, 0.45, 6), trim, x, 2.38, 0, body).rotation.z = -x * 2;
  else {
    put(new THREE.BoxGeometry(0.08, 0.3, 0.45), toon(0xd8283a), 0, 2.36, -0.05, body);
    put(new THREE.BoxGeometry(0.52, 0.06, 0.52), trim, 0, 2.24, 0, body);
  }
  for (const x of [-0.42, 0.42]) put(new THREE.BoxGeometry(0.3, 0.2, 0.46), steel, x, 1.68, 0, body);
  const legs: THREE.Group[] = [];
  for (const x of [-0.18, 0.18]) {
    const leg = new THREE.Group();
    leg.position.set(x, 0.9, 0);
    put(new THREE.BoxGeometry(0.26, 0.88, 0.3), steel, 0, -0.44, 0, leg);
    put(new THREE.BoxGeometry(0.28, 0.14, 0.38), trim, 0, -0.84, 0.04, leg);
    body.add(leg);
    legs.push(leg);
  }
  const arm = (x: number) => {
    const a = new THREE.Group();
    a.position.set(x, 1.62, 0);
    put(new THREE.BoxGeometry(0.2, 0.72, 0.22), steel, 0, -0.36, 0, a);
    put(new THREE.BoxGeometry(0.22, 0.18, 0.24), trim, 0, -0.76, 0, a);
    body.add(a);
    return a;
  };
  const armR = arm(0.48), armL = arm(-0.48);
  armR.rotation.order = "YXZ";
  // The sword sticks out of the right hand along the arm, so raising the arm raises the sword.
  const blade = new THREE.MeshStandardMaterial({ color: dark ? 0x4a3a5a : 0xeef4ff, metalness: 0.9, roughness: 0.15, emissive: dark ? 0x3a0a1a : 0x1a2a3a });
  put(new THREE.BoxGeometry(0.4, 0.06, 0.08), trim, 0, -0.86, 0, armR);
  put(new THREE.BoxGeometry(0.1, 1.25, 0.04), blade, 0, -1.5, 0, armR);
  put(new THREE.BoxGeometry(0.1, 0.1, 0.1), trim, 0, -0.72, 0, armR);
  // Shield on the left arm.
  put(new THREE.BoxGeometry(0.08, 0.7, 0.55), dark ? steel : toon(0x2a5ad8), -0.14, -0.5, 0.05, armL);
  put(new THREE.BoxGeometry(0.09, 0.3, 0.12), trim, -0.15, -0.5, 0.05, armL);
  put(new THREE.BoxGeometry(0.09, 0.12, 0.3), trim, -0.15, -0.5, 0.05, armL);
  const capeGeo = new THREE.PlaneGeometry(0.75, 1.35, 3, 6).translate(0, -0.67, 0);
  const cape = new THREE.Mesh(capeGeo, toon(dark ? 0x1a0a1a : 0xd8283a, { side: THREE.DoubleSide }));
  cape.position.set(0, 1.72, -0.24);
  body.add(cape);
  // A white swoosh that shows the path of a sideways sword swing.
  const swoosh = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.3, 24, 1, -0.2, Math.PI * 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: dark ? 0xc86aff : 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  swoosh.position.set(0, 1.55, 0);
  swoosh.rotation.y = Math.PI;
  body.add(swoosh);
  return { root, body, armR, armL, legs, cape, eyes, swoosh };
}
function pose(r: Rig, t: number, o: { run?: number; swing?: number; raise?: number; idle?: boolean; spin?: boolean }) {
  const run = o.run ?? 0;
  const ph = t * 12;
  r.legs[0].rotation.x = Math.sin(ph) * 0.8 * run;
  r.legs[1].rotation.x = -Math.sin(ph) * 0.8 * run;
  r.body.position.y = Math.abs(Math.sin(ph)) * 0.08 * run;
  r.armL.rotation.x = -0.6 + Math.sin(ph) * 0.3 * run;
  let ax = -0.5 - Math.sin(ph) * 0.3 * run;
  if (o.raise) ax = THREE.MathUtils.lerp(ax, -Math.PI, o.raise);
  r.armR.rotation.x = ax;
  r.armR.rotation.y = 0;
  r.body.rotation.y = 0;
  const sw = r.swoosh.material as THREE.MeshBasicMaterial;
  sw.opacity = 0;
  if (o.swing !== undefined) {
    // Swing the sword sideways, from the left all the way across to the right.
    r.armR.rotation.x = -1.45;
    r.armR.rotation.y = THREE.MathUtils.lerp(-1.5, 1.2, o.swing);
    r.body.rotation.y = THREE.MathUtils.lerp(0.5, -0.5, o.swing);
    sw.opacity = Math.sin(o.swing * Math.PI) * 0.75;
  }
  if (o.spin) {
    r.armR.rotation.x = -1.45;
    r.armR.rotation.y = 1.3;
    sw.opacity = 0.6;
  }
  r.cape.rotation.x = 0.15 + run * 0.6 + Math.sin(t * 5) * 0.08;
  r.body.rotation.x = run * 0.15;
}

function buildSkeleton(): THREE.Group {
  const g = new THREE.Group();
  const bone = toon(0xeee8d8);
  put(new THREE.BoxGeometry(0.42, 0.42, 0.4), bone, 0, 1.85, 0, g);
  for (const x of [-0.1, 0.1]) put(new THREE.BoxGeometry(0.1, 0.1, 0.05), glow(0x5aff8a), x, 1.88, 0.2, g);
  put(new THREE.BoxGeometry(0.08, 0.8, 0.08), bone, 0, 1.25, 0, g);
  for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.5 - i * 0.05, 0.05, 0.25), bone, 0, 1.5 - i * 0.14, 0, g);
  put(new THREE.BoxGeometry(0.4, 0.1, 0.15), bone, 0, 0.85, 0, g);
  for (const x of [-0.14, 0.14]) put(new THREE.BoxGeometry(0.07, 0.85, 0.07), bone, x, 0.42, 0, g);
  for (const x of [-0.32, 0.32]) put(new THREE.BoxGeometry(0.07, 0.7, 0.07), bone, x, 1.25, 0.1, g).rotation.x = -0.6;
  put(new THREE.BoxGeometry(0.06, 0.9, 0.03), toon(0x7a7a80), 0.34, 1.3, 0.55, g).rotation.x = -1.2;
  return g;
}

interface Bit { m: THREE.Mesh; vel: THREE.Vector3; life: number; spin: number; fall: boolean; grow: number }
const BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const GOLD_MAT = glow(0xffd23a, 0.95);
const BONE_MAT = toon(0xeee8d8);
const SHADOW_MAT = glow(0x5a2a8a, 0.8);
const SPARK_MAT = glow(0xfff0a0, 0.95);

export class KnightTrailer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.1, 3000);
  private audio: AudioContext | null = null;
  private music: GainNode | null = null;
  private playing = false;
  private t = 0;
  private last = performance.now();
  private sky!: THREE.ShaderMaterial;
  private moon!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private knight!: Rig;
  private boss!: Rig;
  private skeletons: { g: THREE.Group; z: number; dead: boolean }[] = [];
  private risers: THREE.Group[] = [];
  private fireballs: { m: THREE.Mesh; at: number }[] = [];
  private popEl!: HTMLDivElement;
  private gate!: THREE.Mesh;
  private lid!: THREE.Group;
  private torches: THREE.PointLight[] = [];
  private bits: Bit[] = [];
  private ring!: THREE.Mesh;
  private sunBall!: THREE.Mesh;
  private fired = new Set<string>();
  private ui = {} as { words: HTMLDivElement; bars: HTMLDivElement[]; fade: HTMLDivElement; menu: HTMLDivElement; title: HTMLDivElement };

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.fog = new THREE.Fog(0x1a2a5a, 120, 420);
    this.hemi = new THREE.HemisphereLight(0x8aa8e8, 0x1a1a2a, 0.9);
    this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0xb8c8ff, 1.4);
    this.moon.position.set(-100, 200, -300);
    this.scene.add(this.moon);
    this.buildWorld();
    this.buildUi();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("keydown", (e) => { if (e.code === "Escape" && this.playing) this.end(); });
    this.resize();
    this.showStart();
    requestAnimationFrame(() => this.frame());
  }

  // --- The sets ---
  private torch(x: number, y: number, z: number, parent: THREE.Group) {
    put(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 6), toon(0x5a3a1a), x, y, z, parent);
    put(new THREE.ConeGeometry(0.18, 0.5, 6), glow(0xffa030, 0.95), x, y + 0.55, z, parent);
    const l = new THREE.PointLight(0xff9a3a, 6, 16, 1.5);
    l.position.set(x, y + 0.8, z);
    this.scene.add(l);
    this.torches.push(l);
  }
  private buildWorld() {
    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x050a20) }, bottom: { value: new THREE.Color(0x1a2a5a) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.5 + 0.05, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.7)), 1.0); }",
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), this.sky));
    // Moon and stars.
    const moon = new THREE.Mesh(new THREE.SphereGeometry(30, 20, 14), glow(0xf0f0ff));
    moon.position.set(-150, 260, -900);
    this.scene.add(moon);
    const stars = new THREE.Group();
    for (let i = 0; i < 300; i++) {
      const a = rnd(0, Math.PI * 2), b = rnd(0.1, 1.4);
      put(BOX_GEO, glow(0xffffff), Math.cos(a) * Math.cos(b) * 2000, Math.sin(b) * 2000, Math.sin(a) * Math.cos(b) * 2000, stars).scale.setScalar(rnd(2, 5));
    }
    this.scene.add(stars);
    this.sunBall = new THREE.Mesh(new THREE.SphereGeometry(60, 20, 14), glow(0xffd890));
    this.sunBall.position.set(200, -80, -1200);
    this.scene.add(this.sunBall);
    const world = new THREE.Group();
    const grass = toon(0x2a4a3a), stone = toon(0x6a6a78), darkStone = toon(0x3a3a48), wood = toon(0x5a3a1a);
    put(new THREE.PlaneGeometry(600, 700).rotateX(-Math.PI / 2), grass, 0, 0, -100, world);
    // The hill the knight stands on.
    put(new THREE.CylinderGeometry(6, 18, 4, 16), grass, HILL.x, HILL.y - 2, HILL.z, world);
    put(new THREE.DodecahedronGeometry(1.5), stone, HILL.x + 2.5, 0.5, HILL.z - 1, world);
    // A dark forest.
    for (let i = 0; i < 160; i++) {
      const x = rnd(-250, 250), z = rnd(-120, 200);
      if (Math.abs(x) < 25 && z > -150 && z < 20) continue;
      const h = rnd(6, 14);
      put(new THREE.ConeGeometry(h * 0.3, h, 7), toon(rnd(0, 1) < 0.5 ? 0x1a3a2a : 0x2a4a32), x, h / 2, z, world);
    }
    // The castle.
    const c = CASTLE;
    put(new THREE.BoxGeometry(60, 18, 30), stone, c.x, 9, c.z - 15, world);
    for (let i = -4; i <= 4; i++) put(new THREE.BoxGeometry(3, 3, 3), stone, c.x + i * 7, 19.5, c.z, world);
    for (const x of [-32, 32]) {
      put(new THREE.CylinderGeometry(7, 8, 32, 12), stone, c.x + x, 16, c.z - 2, world);
      put(new THREE.ConeGeometry(9, 14, 12), toon(0x3a1a3a), c.x + x, 39, c.z - 2, world);
    }
    put(new THREE.CylinderGeometry(9, 10, 50, 12), darkStone, c.x, 25, c.z - 25, world);
    put(new THREE.ConeGeometry(12, 20, 12), toon(0x3a1a3a), c.x, 60, c.z - 25, world);
    for (let i = 0; i < 18; i++) put(new THREE.BoxGeometry(1.2, 2, 0.3), glow(0xffc860), c.x + rnd(-28, 28), rnd(6, 16), c.z + 0.2, world);
    for (let i = 0; i < 6; i++) put(new THREE.BoxGeometry(1.2, 2, 0.3), glow(0xff4a4a), c.x + rnd(-6, 6), rnd(20, 45), c.z - 15.9, world);
    put(new THREE.BoxGeometry(10, 12, 0.6), glow(0x1a0a0a), c.x, 6, c.z + 0.1, world);
    // Bridge to the gate, over a moat.
    put(new THREE.BoxGeometry(80, 0.5, 14), toon(0x1a2a4a), c.x, 0.05, c.z + 12, world);
    put(new THREE.BoxGeometry(8, 0.6, 60), wood, c.x, 0.6, c.z + 30, world);
    // The dungeon: a long stone hall with a ceiling.
    const d = DUNGEON;
    put(new THREE.BoxGeometry(10, 0.4, 100), darkStone, d.x, 0, d.z - 45, world);
    put(new THREE.BoxGeometry(10, 0.4, 100), darkStone, d.x, 7, d.z - 45, world);
    for (const s of [-1, 1]) {
      put(new THREE.BoxGeometry(0.6, 7, 100), stone, d.x + s * 5, 3.5, d.z - 45, world);
      for (let z = 0; z > -95; z -= 4) put(new THREE.BoxGeometry(0.7, 0.3, 3.8), darkStone, d.x + s * 4.9, rnd(1, 6), d.z + z, world);
    }
    for (const [s, z] of [[-1, -5], [1, -18], [-1, -31], [1, -44], [-1, -57]] as const) this.torch(d.x + s * 4.4, 3, d.z + z, world);
    for (const z of [-12, -19, -26, -33, -40, -47]) {
      const sk = buildSkeleton();
      sk.position.set(d.x + rnd(-1, 1), 0.2, d.z + z);
      sk.rotation.y = Math.PI;
      this.scene.add(sk);
      this.skeletons.push({ g: sk, z: d.z + z, dead: false });
    }
    // The treasure vault.
    const v = VAULT;
    put(new THREE.BoxGeometry(24, 0.4, 24), darkStone, v.x, 0, v.z, world);
    for (const [dx, dz, w, dd] of [[0, -12, 24, 0.6], [-12, 0, 0.6, 24], [12, 0, 0.6, 24]] as const) put(new THREE.BoxGeometry(w, 10, dd), stone, v.x + dx, 5, v.z + dz, world);
    for (let i = 0; i < 40; i++) put(BOX_GEO, toon(0xe8b830), v.x + rnd(-10, 10), rnd(0, 0.5), v.z + rnd(-10, -3), world).scale.set(rnd(0.6, 2), rnd(0.3, 1.5), rnd(0.6, 2));
    for (let i = 0; i < 25; i++) put(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 10), toon(0xffd23a), v.x + rnd(-9, 9), 0.25, v.z + rnd(-9, 4), world);
    for (const x of [-7, 7]) put(new THREE.OctahedronGeometry(0.6), glow(x < 0 ? 0x5aff8a : 0xff5ab8), v.x + x, 1.5, v.z - 9, world);
    this.torch(v.x - 11, 3, v.z - 6, world);
    this.torch(v.x + 11, 3, v.z - 6, world);
    // The big chest.
    const chest = new THREE.Group();
    chest.position.set(v.x, 0.2, v.z - 4);
    put(new THREE.BoxGeometry(2.2, 1.2, 1.4), wood, 0, 0.6, 0, chest);
    put(new THREE.BoxGeometry(2.3, 0.15, 1.5), toon(0xe8b830), 0, 0.1, 0, chest);
    put(new THREE.BoxGeometry(2.05, 0.1, 1.25), glow(0xffe060), 0, 1.15, 0, chest);
    this.lid = new THREE.Group();
    this.lid.position.set(0, 1.2, -0.7);
    put(new THREE.BoxGeometry(2.2, 0.4, 1.4), wood, 0, 0.2, 0.7, this.lid);
    put(new THREE.BoxGeometry(2.3, 0.12, 0.2), toon(0xe8b830), 0, 0.2, 1.4, this.lid);
    chest.add(this.lid);
    this.scene.add(chest);
    // The Shadow King's arena.
    const a = ARENA;
    put(new THREE.CylinderGeometry(30, 30, 0.6, 32), darkStone, a.x, 0, a.z, world);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      put(new THREE.CylinderGeometry(1.2, 1.4, 14, 8), stone, a.x + Math.sin(ang) * 26, 7, a.z + Math.cos(ang) * 26, world);
      put(new THREE.CylinderGeometry(1, 0.6, 1, 8), darkStone, a.x + Math.sin(ang) * 26, 14.5, a.z + Math.cos(ang) * 26, world);
      put(new THREE.ConeGeometry(0.8, 1.6, 6), glow(0xff3a5a, 0.9), a.x + Math.sin(ang) * 26, 15.6, a.z + Math.cos(ang) * 26, world);
    }
    this.scene.add(bake(world));
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xff3a5a, 5, 60, 1.2);
      l.position.set(a.x + Math.sin(i * 2.1) * 20, 12, a.z + Math.cos(i * 2.1) * 20);
      this.scene.add(l);
    }
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 40).rotateX(-Math.PI / 2), glow(0xb86aff, 0.8));
    this.ring.visible = false;
    this.scene.add(this.ring);
    this.knight = buildKnight(false);
    this.scene.add(this.knight.root);
    this.boss = buildKnight(true);
    this.boss.root.scale.setScalar(4);
    this.boss.root.position.set(a.x, 0.3, a.z - 14);
    this.scene.add(this.boss.root);
  }

  // --- Screens ---
  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, { fontFamily: "Georgia, 'Times New Roman', serif", color: "#fff", ...style });
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }
  private button(label: string, color: string, parent: HTMLElement, onClick: () => void) {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, { fontFamily: "inherit", fontSize: "24px", fontWeight: "900", color: "#fff", background: color, border: "3px solid #e8c860", borderRadius: "14px", padding: "12px 24px", cursor: "pointer", boxShadow: "0 4px 10px rgba(0,0,0,0.4)", textShadow: "0 1px 3px #000" });
    b.onclick = () => onClick();
    parent.appendChild(b);
  }
  private buildUi() {
    this.ui.bars = [0, 1].map((i) => this.div({ position: "fixed", left: "0", right: "0", height: "0", background: "#000", [i ? "bottom" : "top"]: "0", transition: "height 1s", zIndex: "2" }));
    this.ui.fade = this.div({ position: "fixed", inset: "0", background: "#000", opacity: "0", pointerEvents: "none", zIndex: "3" });
    this.ui.words = this.div({ position: "fixed", left: "0", right: "0", top: "50%", transform: "translateY(-50%)", textAlign: "center", fontWeight: "900", textShadow: "0 3px 14px rgba(0,0,0,0.8)", opacity: "0", pointerEvents: "none", zIndex: "4", letterSpacing: "3px", color: "#f8ecc8" });
    this.ui.title = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px", pointerEvents: "none", zIndex: "4", textAlign: "center" });
    this.ui.title.innerHTML = `<div style="font-size:min(13vw,104px);font-weight:900;color:#f8e8b0;text-shadow:0 5px 0 #6a4a1a,0 10px 24px rgba(0,0,0,0.7)">⚔️ KNIGHT<br>QUEST</div><div id="soon" style="font-size:30px;font-weight:900;text-shadow:0 2px 8px #000;opacity:0;transition:opacity 1s">Coming soon to Pixel Game</div>`;
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "rgba(10,10,30,0.6)", zIndex: "5", textAlign: "center" });
    this.popEl = this.div({ position: "fixed", left: "62%", top: "38%", fontSize: "min(10vw,84px)", fontWeight: "900", fontFamily: "'Trebuchet MS', sans-serif", textShadow: "0 0 4px #000, 4px 4px 0 #000", opacity: "0", pointerEvents: "none", zIndex: "4" });
  }
  private showStart() {
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.div({ fontSize: "54px", fontWeight: "900", color: "#f8e8b0", textShadow: "0 4px 0 #6a4a1a, 0 8px 16px rgba(0,0,0,0.6)" }, m, "🎬 Knight Quest");
    this.div({ fontSize: "22px" }, m, "The official trailer · 1 minute · 🔊 turn your sound on!");
    this.button("▶ Play trailer", "#8a1a2a", m, () => this.play());
    this.button("⬅ All games", "#3a4a6a", m, () => (location.search = ""));
  }
  private reset() {
    for (const b of this.bits) this.scene.remove(b.m);
    this.bits = [];
    this.fired.clear();
    for (const s of this.skeletons) { s.dead = false; s.g.visible = true; }
    this.boss.root.visible = true;
    this.boss.root.scale.setScalar(4);
    for (const r of this.risers) this.scene.remove(r);
    this.risers = [];
    for (const f of this.fireballs) this.scene.remove(f.m);
    this.fireballs = [];
    this.popAt = -10;
    this.popText = "";
  }
  private play() {
    this.ui.menu.style.display = "none";
    this.ui.title.style.display = "none";
    (this.ui.title.querySelector("#soon") as HTMLElement).style.opacity = "0";
    this.reset();
    this.t = 0;
    this.playing = true;
    this.last = performance.now();
    for (const b of this.ui.bars) b.style.height = "9vh";
    this.startMusic();
  }
  private end() {
    this.playing = false;
    this.stopMusic();
    for (const b of this.ui.bars) b.style.height = "0";
    this.ui.words.style.opacity = "0";
    this.ui.fade.style.opacity = "0";
    this.ui.title.style.display = "none";
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.div({ fontSize: "48px", fontWeight: "900", color: "#f8e8b0" }, m, "⚔️ Knight Quest");
    this.div({ fontSize: "22px" }, m, "Coming soon!");
    this.button("🔁 Watch again", "#8a1a2a", m, () => this.play());
    this.button("⬅ All games", "#3a4a6a", m, () => (location.search = ""));
  }

  // --- Music ---
  private startMusic() {
    if (!this.audio) { try { this.audio = new AudioContext(); } catch { return; } }
    const a = this.audio;
    if (a.state === "suspended") void a.resume();
    this.stopMusic();
    const out = a.createGain();
    out.gain.value = 0.8;
    out.connect(a.destination);
    this.music = out;
    const t0 = a.currentTime + 0.1;
    const note = (f: number, at: number, dur: number, type: OscillatorType, vol: number) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(out);
      o.start(t0 + at);
      o.stop(t0 + at + dur + 0.05);
    };
    const drum = (at: number, vol: number, freq: number, dur: number) => {
      const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
      const s = a.createBufferSource();
      s.buffer = buf;
      const f = a.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = freq;
      const g = a.createGain();
      g.gain.value = vol;
      s.connect(f).connect(g).connect(out);
      s.start(t0 + at);
    };
    // D minor, B flat, F, C: brave and a bit spooky.
    const chords = [[146.8, 174.6, 220], [116.5, 146.8, 174.6], [174.6, 220, 261.6], [130.8, 164.8, 196]];
    const beat = 0.5;
    for (let bar = 0; bar * 4 * beat < 60; bar++) {
      const at = bar * 4 * beat;
      const ch = chords[bar % 4];
      const boss = at >= 36 && at < 54;
      const loud = boss ? 1.4 : at >= 12 ? 1 : 0.6;
      for (const f of ch) note(f, at, 4 * beat, "sawtooth", 0.018 * loud);
      note(ch[0] / 2, at, 4 * beat, "triangle", 0.09 * loud);
      if (at >= 6) for (let i = 0; i < 4; i++) note(ch[(i + 1) % 3] * 2, at + i * beat, beat * 0.9, "triangle", 0.04 * loud);
      if (at >= 12) for (let b = 0; b < 4; b++) {
        drum(at + b * beat, 0.55 * loud, 140, 0.3);
        if (boss || b % 2) drum(at + b * beat + (boss ? beat / 2 : 0), 0.25 * loud, 2500, 0.15);
      }
    }
    // Sword clangs, the slam and the boss falling.
    // Sword clangs and whooshes.
    for (const at of [9, 43.6, 44.1, 44.6, 45.85, 46.45, 47.05]) { note(1800, at, 0.5, "square", 0.04); note(2400, at, 0.3, "sine", 0.05); drum(at, 0.3, 6000, 0.2); }
    for (const at of [21.6, 22.7, 23.8, 24.8, 25.9, 27, 41.4, 48.4]) drum(at, 0.35, 1800, 0.35);
    drum(36, 0.8, 60, 1.6); // roar
    drum(40, 1, 90, 1.5); // slam
    drum(48.75, 0.6, 1400, 0.6); // spin
    drum(51.05, 1, 80, 2); // final strike
    drum(53.05, 1, 70, 2.5); // he bursts
    note(220, 30, 1.5, "sine", 0.06); note(330, 30.2, 1.5, "sine", 0.05); note(440, 30.4, 1.5, "sine", 0.05);
    for (const f of [146.8, 293.7, 349.2, 440, 587.3]) note(f, 60, 7, "sawtooth", 0.03);
    drum(60, 1, 110, 2);
  }
  private stopMusic() {
    if (!this.music || !this.audio) return;
    const g = this.music;
    g.gain.setTargetAtTime(0, this.audio.currentTime, 0.2);
    setTimeout(() => g.disconnect(), 800);
    this.music = null;
  }

  // --- Effects ---
  private burst(at: THREE.Vector3, mat: THREE.Material, n: number, size: number, speed: number, fall = true, grow = 0) {
    for (let i = 0; i < n && this.bits.length < 500; i++) {
      const m = new THREE.Mesh(BOX_GEO, mat);
      m.position.copy(at);
      m.scale.setScalar(size * rand(0.5, 1.3));
      this.scene.add(m);
      this.bits.push({ m, vel: new THREE.Vector3(rand(-1, 1), rand(0.2, 1.3), rand(-1, 1)).multiplyScalar(speed), life: rand(0.8, 1.6), spin: rand(-8, 8), fall, grow });
    }
  }
  private once(key: string, t: number, at: number, fn: () => void) {
    if (t >= at && !this.fired.has(key)) { this.fired.add(key); fn(); }
  }

  // --- The movie ---
  private frame() {
    requestAnimationFrame(() => this.frame());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.playing) {
      this.t += dt;
      if (this.t >= LENGTH) this.end();
    }
    this.direct(this.playing ? this.t : 8 + (now / 1000) % 3, dt);
    this.renderer.render(this.scene, this.camera);
  }
  private direct(t: number, dt: number) {
    const k = this.knight, cam = this.camera, look = new THREE.Vector3();
    const now = performance.now() / 1000;
    for (const [i, l] of this.torches.entries()) l.intensity = 5 + Math.sin(now * 13 + i * 3) * 1.2 + Math.sin(now * 7 + i) * 0.8;
    // Dawn at the end.
    const dawn = smooth(54, 59, t);
    this.sky.uniforms.top.value.setHex(0x050a20).lerp(new THREE.Color(0x3a6ac8), dawn);
    this.sky.uniforms.bottom.value.setHex(0x1a2a5a).lerp(new THREE.Color(0xffb070), dawn);
    (this.scene.fog as THREE.Fog).color.copy(this.sky.uniforms.bottom.value);
    this.hemi.intensity = 0.9 + dawn * 0.8;
    this.sunBall.position.y = -80 + dawn * 200;
    let shake = 0;
    if (t < 6) {
      // Over the dark forest toward the castle.
      const u = t / 6;
      k.root.visible = false;
      cam.position.set(30 - u * 20, 22 - u * 6, 80 - u * 50);
      look.set(CASTLE.x, 20, CASTLE.z);
    } else if (t < 12 || (t >= 54 && t < 60)) {
      // On the hill. Raises the sword at 9 (and again at sunrise).
      k.root.visible = true;
      k.root.position.copy(HILL);
      k.root.rotation.y = Math.PI;
      const raise = t < 12 ? smooth(8.5, 9.3, t) : smooth(55, 56, t);
      pose(k, t, { raise });
      this.once(t < 12 ? "glint" : "glint2", t, t < 12 ? 9.3 : 56, () => this.burst(new THREE.Vector3(HILL.x, 4.4, HILL.z), SPARK_MAT, 14, 0.12, 4, false, -0.5));
      const a = t < 12 ? 0.9 - (t - 6) * 0.1 : 2.6 + (t - 54) * 0.08;
      const r = t < 12 ? 6.5 - (t - 6) * 0.25 : 12;
      cam.position.set(HILL.x + Math.sin(a) * r, 1.2 + (t < 12 ? 0 : 3), HILL.z + Math.cos(a) * r);
      look.set(HILL.x, 2 + raise * 0.6, HILL.z);
    } else if (t < 20) {
      // Run across the bridge as the gate opens.
      const z = CASTLE.z + 60 - (t - 12) * 7;
      k.root.visible = true;
      k.root.position.set(CASTLE.x, 0.9, Math.max(CASTLE.z + 3, z));
      k.root.rotation.y = Math.PI;
      pose(k, t, { run: 1 });
      if (t < 16) {
        cam.position.set(CASTLE.x + 6, 2.5, k.root.position.z + 9);
        look.copy(k.root.position).add(new THREE.Vector3(0, 2, -6));
      } else {
        cam.position.set(CASTLE.x - 14, 3, CASTLE.z + 22);
        look.set(CASTLE.x, 6, CASTLE.z + 5);
      }
    } else if (t < 28) {
      // Down the dungeon hall, slashing skeletons.
      const d = DUNGEON;
      const z = d.z - (t - 20) * 6.5;
      k.root.visible = true;
      k.root.position.set(d.x, 0.2, z);
      k.root.rotation.y = Math.PI;
      let swing: number | undefined;
      for (const [i, s] of this.skeletons.entries()) {
        const gap = z - s.z;
        s.g.position.y = 0.2 + Math.abs(Math.sin(now * 6 + i)) * 0.05;
        s.g.rotation.z = Math.sin(now * 4 + i) * 0.05;
        // They lunge at the knight when he gets close.
        if (!s.dead && gap < 7) s.g.position.z = s.z + Math.min(2, (7 - gap) * 0.5);
        if (!s.dead && gap < 3.5 && gap > 0.8) swing = 1 - (gap - 0.8) / 2.7;
        if (!s.dead && gap < 2) {
          this.pop("SMASH!", "#ffffff");
          s.dead = true;
          s.g.visible = false;
          this.burst(new THREE.Vector3(s.g.position.x, 1.2, s.z), BONE_MAT, 18, 0.18, 6);
          this.burst(new THREE.Vector3(s.g.position.x, 1.5, s.z), SPARK_MAT, 8, 0.1, 5, false);
        }
      }
      pose(k, t, { run: 0.9, swing });
      cam.position.set(d.x + 3.2, 1.6, z + 6);
      look.set(d.x, 1.5, z - 5);
    } else if (t < 36) {
      // The treasure vault: the big chest pops open.
      const v = VAULT;
      const walk = smooth(28, 30, t);
      k.root.visible = true;
      k.root.position.set(v.x, 0.2, v.z + 6 - walk * 7);
      k.root.rotation.y = Math.PI;
      pose(k, t, { run: t < 30 ? 0.6 : 0, raise: smooth(32, 33, t) });
      this.lid.rotation.x = -smooth(30, 30.8, t) * 1.9;
      this.once("gold", t, 30.4, () => this.burst(new THREE.Vector3(v.x, 1.6, v.z - 4), GOLD_MAT, 50, 0.2, 7, true));
      if (t > 30.5 && t < 34 && Math.random() < 0.5) this.burst(new THREE.Vector3(v.x + rand(-1, 1), 1.4, v.z - 4), SPARK_MAT, 1, 0.08, 2, false, -0.5);
      const u = (t - 28) / 8;
      cam.position.set(v.x + 5 - u * 3, 2.2 + u, v.z + 4 - u * 2);
      look.set(v.x, 1.2, v.z - 3);
    } else if (t < 54) {
      // The Shadow King! A real fight: slam, sword sweep, fireballs, combo, skeletons, final strike.
      const a = ARENA, b = this.boss;
      k.root.visible = true;
      b.root.position.set(a.x, 0.3, a.z - 14);
      b.root.rotation.y = 0;
      for (const e of b.eyes) (e.material as THREE.MeshBasicMaterial).color.setHex(t > 37 ? 0xff2a2a : 0x3a0a0a);
      // His moves.
      const lift = smooth(38, 39.6, t) * (1 - smooth(39.8, 40.05, t));
      const bossSweep = t > 41.4 && t < 42.4 ? (t - 41.4) / 1 : undefined;
      const throwArm = t > 43.2 && t < 44.8 ? 0.6 + Math.sin((t - 43.2) * 12) * 0.2 : 0;
      pose(b, t, { raise: Math.max(lift, throwArm), swing: bossSweep });
      if (t >= 39.8 && t < 41.3) b.armR.rotation.x = -0.4;
      if (t > 36 && t < 37.5) shake = 0.15; // his roar
      this.once("slam", t, 40, () => {
        this.ring.visible = true;
        this.burst(new THREE.Vector3(a.x, 0.6, a.z - 4), SHADOW_MAT, 30, 0.5, 10, true);
      });
      if (this.ring.visible) {
        const u = t - 40;
        this.ring.position.set(a.x, 0.4, a.z - 4);
        this.ring.scale.setScalar(1 + u * 22);
        (this.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 - u * 0.8);
        if (u > 1) this.ring.visible = false;
      }
      if (t > 40 && t < 40.6) shake = 0.6;
      // Fireballs: three shadow balls fly at the knight, who blocks them with the shield.
      for (const [i, at] of [43.2, 43.7, 44.2].entries()) this.once(`fb${i}`, t, at, () => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), glow(0xb86aff, 0.9));
        this.scene.add(m);
        this.fireballs.push({ m, at });
      });
      // Skeletons climb out of the floor around the knight.
      if (t > 47.4 && !this.risers.length) for (let i = 0; i < 5; i++) {
        const sk = buildSkeleton();
        const ang = (i / 5) * Math.PI * 2;
        sk.position.set(a.x + Math.sin(ang) * 3.2, -2, a.z - 6 + Math.cos(ang) * 3.2);
        sk.lookAt(a.x, 0, a.z - 6);
        this.scene.add(sk);
        this.risers.push(sk);
      }
      // Where the knight is: jumps the slam, ducks the sweep, blocks, charges in, combos, spins, then the big jump.
      const kx = a.x + 3 - smooth(41, 41.4, t) * 3, kzBase = a.z + 10 - smooth(45, 45.7, t) * 16 + smooth(47.2, 47.5, t) * 0;
      const jump = t > 40 && t < 41 ? Math.sin((t - 40) * Math.PI) * 3 : 0;
      // The final strike: a huge leap in slow motion.
      const leap = t > 49.8 && t < 51.05 ? Math.sin(((t - 49.8) / 1.25) * Math.PI * 0.5) * 9 * (t < 50.9 ? 1 : 1 - (t - 50.9) / 0.15) : 0;
      const leapZ = smooth(49.8, 51, t) * -2.5;
      k.root.position.set(kx, 0.3 + jump + leap, kzBase + leapZ);
      k.root.rotation.y = Math.PI;
      const duck = t > 41.4 && t < 42.4 ? Math.sin(((t - 41.4) / 1) * Math.PI) : 0;
      const combo = [45.7, 46.3, 46.9].map((s0) => (t > s0 && t < s0 + 0.4 ? (t - s0) / 0.4 : -1)).find((v) => v >= 0);
      const spinning = t > 48.4 && t < 49.1;
      pose(k, t, {
        run: (t > 45 && t < 45.7) || (t > 49.2 && t < 49.8) ? 1 : 0,
        swing: combo,
        raise: leap > 0 ? 1 : t > 43 && t < 45 ? 0.3 : 0,
        spin: spinning,
      });
      if (spinning) k.root.rotation.y = Math.PI + ((t - 48.4) / 0.7) * Math.PI * 2;
      k.body.position.y -= duck * 0.6;
      k.body.rotation.x += duck * 0.9;
      // Shield up for the fireballs.
      if (t > 43 && t < 45) k.armL.rotation.set(-1.5, 0.6, 0);
      else k.armL.rotation.set(k.armL.rotation.x, 0, 0);
      const shield = k.root.position.clone().add(new THREE.Vector3(0, 1.6, -1));
      const hand = b.root.position.clone().add(new THREE.Vector3(1.9, 7, 1.5));
      this.fireballs = this.fireballs.filter((f) => {
        const u = (t - f.at) / 0.45;
        f.m.position.lerpVectors(hand, shield, Math.min(1, u));
        f.m.rotation.y += dt * 10;
        if (u < 1) return true;
        this.burst(shield, SPARK_MAT, 14, 0.12, 7, false);
        this.burst(shield, SHADOW_MAT, 8, 0.25, 4, false);
        this.scene.remove(f.m);
        return false;
      });
      if (POPS.some((p) => p.text === "CLANG!" && t > p.at && t < p.at + 0.12)) shake = 0.25;
      // Combo hits.
      for (const [i, at] of [45.85, 46.45, 47.05].entries()) this.once(`hit${i}`, t, at, () => {
        this.burst(new THREE.Vector3(a.x, 4, a.z - 10.5), SPARK_MAT, 20, 0.15, 9, false);
        b.body.position.x = i % 2 ? -0.2 : 0.2;
      });
      if ([45.85, 46.45, 47.05].some((at) => t > at && t < at + 0.25)) { shake = 0.3; for (const e of b.eyes) (e.material as THREE.MeshBasicMaterial).color.setHex(0xffffff); }
      b.body.position.x *= 0.85;
      // He staggers to one knee after the combo.
      const kneel = smooth(47.1, 47.4, t) * (1 - smooth(48, 48.4, t)) + smooth(51.05, 51.3, t);
      b.body.rotation.x = kneel * 0.35;
      b.root.position.y = 0.3 - kneel * 1.2;
      // The risers come up, then the spin attack wipes them out.
      for (const [i, sk] of this.risers.entries()) {
        sk.position.y = Math.min(0.3, -2 + (t - 47.4) * 3);
        sk.rotation.z = Math.sin(now * 5 + i) * 0.08;
      }
      this.once("spin", t, 48.75, () => {
        for (const sk of this.risers) {
          this.burst(sk.position.clone().add(new THREE.Vector3(0, 1.2, 0)), BONE_MAT, 14, 0.18, 7);
          sk.visible = false;
        }
      });
      // FINAL STRIKE!
      this.once("final", t, 51.05, () => {
        this.burst(new THREE.Vector3(a.x, 8, a.z - 12), SPARK_MAT, 40, 0.25, 15, false);
        this.ring.visible = true;
      });
      if (t > 51.05 && t < 51.8) shake = 0.8;
      // He cracks with light, then bursts.
      if (t > 51.3 && t < 53) for (const e of b.eyes) (e.material as THREE.MeshBasicMaterial).color.setHex(Math.floor(t * 12) % 2 ? 0xffffff : 0xffe060);
      if (t > 51.6 && t < 53 && Math.random() < 0.6) this.burst(b.root.position.clone().add(new THREE.Vector3(rand(-2, 2), rand(2, 9), rand(-1, 1))), SPARK_MAT, 2, 0.15, 6, false);
      if (t > 53) {
        b.root.scale.setScalar(4 * Math.max(0.01, 1 - (t - 53) * 1.5));
        b.root.rotation.y = (t - 53) * 6;
      }
      this.once("fall", t, 53.05, () => {
        this.burst(new THREE.Vector3(a.x, 5, a.z - 14), SHADOW_MAT, 60, 0.8, 12, false, 0.8);
        this.burst(new THREE.Vector3(a.x, 5, a.z - 14), SPARK_MAT, 30, 0.2, 14, false);
      });
      if (t > 53.6) b.root.visible = false;
      // Cameras.
      if (t < 40) {
        cam.position.set(a.x + 4, 1.5, a.z + 16);
        look.set(a.x, 6 + smooth(36, 39, t) * 6, a.z - 14);
      } else if (t < 43) {
        cam.position.set(a.x + 16, 4, a.z + 4);
        look.copy(k.root.position).add(new THREE.Vector3(-1, 2, -5));
      } else if (t < 45) {
        cam.position.copy(k.root.position).add(new THREE.Vector3(2.5, 2.2, 4));
        look.copy(k.root.position).add(new THREE.Vector3(0, 2.5, -8));
      } else if (t < 49.8) {
        cam.position.set(a.x - 7, 2.5, a.z + 1);
        look.set(a.x, 3.5, a.z - 9);
      } else if (t < 51.3) {
        cam.position.set(a.x + 5, 0.8, a.z - 1);
        look.copy(k.root.position).add(new THREE.Vector3(0, 1, 0));
      } else {
        cam.position.set(a.x + 10, 5, a.z + 6);
        look.set(a.x, 5, a.z - 12);
      }
    } else {
      // The title, over the castle at sunrise.
      k.root.visible = true;
      k.root.position.copy(HILL);
      pose(k, t, { raise: 1 });
      cam.position.set(HILL.x - 4, 3, HILL.z + 10);
      look.set(CASTLE.x, 14, CASTLE.z);
    }
    // The gate rises.
    this.gate ??= this.makeGate();
    this.gate.position.y = 6 + smooth(13, 16, t) * 11;
    // Flying bits.
    this.bits = this.bits.filter((b) => {
      b.life -= dt;
      if (b.fall) b.vel.y -= 20 * dt;
      b.m.position.addScaledVector(b.vel, dt);
      if (b.m.position.y < 0.25 && b.fall) { b.m.position.y = 0.25; b.vel.multiplyScalar(0.5); b.vel.y = Math.abs(b.vel.y) * 0.3; }
      b.m.rotation.x += b.spin * dt;
      b.m.rotation.y += b.spin * dt;
      if (b.grow) b.m.scale.multiplyScalar(Math.max(0.2, 1 + b.grow * dt));
      if (b.life > 0) return true;
      this.scene.remove(b.m);
      return false;
    });
    if (shake) cam.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(shake));
    cam.lookAt(look);
    if (!this.playing) return;
    const w = WORDS.find((x) => t >= x.at && t < x.end);
    const el = this.ui.words;
    if (w) {
      if (el.dataset.text !== w.text) {
        el.dataset.text = w.text;
        el.textContent = w.text;
        el.style.fontSize = w.big ? "min(9vw,78px)" : "min(6vw,46px)";
      }
      el.style.opacity = String(Math.min(smooth(w.at, w.at + 0.6, t), 1 - smooth(w.end - 0.5, w.end, t)));
    } else el.style.opacity = "0";
    let fade = 1 - smooth(0, 1.5, t);
    for (const c of CUTS) fade = Math.max(fade, 1 - Math.abs(t - c) / 0.3);
    this.ui.fade.style.opacity = String(Math.max(0, Math.min(1, fade)));
    this.ui.fade.style.background = t > 39.9 && t < 40.3 ? "#b86aff" : "#000";
    if (t > 39.9 && t < 40.3) this.ui.fade.style.opacity = "0.5";
    const showTitle = t >= 60;
    this.ui.title.style.display = showTitle ? "flex" : "none";
    if (showTitle) (this.ui.title.querySelector("#soon") as HTMLElement).style.opacity = t > 62 ? "1" : "0";
    // Comic hit words.
    const p = POPS.find((x) => t >= x.at && t < x.at + 0.55);
    if (p) this.pop(p.text, p.color, p.at);
    const age = t - this.popAt;
    this.popEl.style.opacity = String(age < 0.55 ? 1 - Math.max(0, age - 0.35) / 0.2 : 0);
    this.popEl.style.transform = `translate(-50%,-50%) rotate(-8deg) scale(${0.6 + Math.min(1, age * 8) * 0.6})`;
  }
  private popAt = -10;
  private popText = "";
  /** Show a comic word like POW! on screen. */
  private pop(text: string, color: string, at = this.t) {
    if (this.popText === text && Math.abs(this.popAt - at) < 0.01) return;
    this.popText = text;
    this.popAt = at;
    this.popEl.textContent = text;
    this.popEl.style.color = color;
  }
  private makeGate(): THREE.Mesh {
    const g = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 0.4), new THREE.MeshStandardMaterial({ color: 0x3a3a42, metalness: 0.7, roughness: 0.4 }));
    g.position.set(CASTLE.x, 6, CASTLE.z + 0.6);
    this.scene.add(g);
    return g;
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
