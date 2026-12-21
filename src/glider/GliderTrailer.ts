// Sky Island Glider: the trailer. A one-minute 3D movie with camera shots, words and music.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";

const LENGTH = 60; // seconds

// Where the glider flies, as [time, x, y, z]. A smooth curve goes through all of them.
const FLIGHT: [number, number, number, number][] = [
  [0, 0, 63, 24], [12, 0, 63, 25], [14, 0, 52, 60], [17, 20, 38, 120], [20, 60, 40, 170], [23, 100, 52, 200],
  [26, 130, 82, 240], [29, 125, 86, 300], [32, 85, 78, 360], [35, 40, 92, 420], [38, 0, 102, 470],
  [41, -40, 112, 520], [44, -60, 130, 580], [48, -52, 150, 660], [52, -42, 160, 740], [56, -40, 168, 800], [62, -40, 175, 860],
];
const RING_TIMES = [20, 35, 38, 41];
const WORDS: { at: number; end: number; text: string; big?: boolean }[] = [
  { at: 1.5, end: 5.5, text: "Far above the clouds..." },
  { at: 7, end: 11.5, text: "...float the Sky Islands." },
  { at: 12.5, end: 15.5, text: "Jump off.", big: true },
  { at: 20, end: 23.5, text: "Catch the wind.", big: true },
  { at: 24, end: 27.5, text: "Ride the updrafts higher and higher." },
  { at: 29, end: 34, text: "Find hidden secrets on every island." },
  { at: 36, end: 39.5, text: "Swoop.", big: true },
  { at: 39.5, end: 43, text: "Roll. Soar.", big: true },
  { at: 45, end: 50.5, text: "How high can you fly?" },
];

// A smooth curve through the flight points (Catmull-Rom).
function flightAt(t: number, out: THREE.Vector3): THREE.Vector3 {
  const P = FLIGHT;
  let i = 0;
  while (i < P.length - 2 && t > P[i + 1][0]) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
  const u = THREE.MathUtils.clamp((t - p1[0]) / (p2[0] - p1[0]), 0, 1);
  const u2 = u * u, u3 = u2 * u;
  const c = (a: number, b: number, cc: number, d: number) => 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u2 + (-a + 3 * b - 3 * cc + d) * u3);
  return out.set(c(p0[1], p1[1], p2[1], p3[1]), c(p0[2], p1[2], p2[2], p3[2]), c(p0[3], p1[3], p2[3], p3[3]));
}
const smooth = (a: number, b: number, t: number) => { const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// A little random-number maker that gives the same islands every time.
let seed = 7;
const rnd = (a: number, b: number) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };

function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export class GliderTrailer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 1, 0.5, 4000);
  private audio: AudioContext | null = null;
  private music: GainNode | null = null;
  private playing = false;
  private t = 0;
  private last = performance.now();
  private sky!: THREE.ShaderMaterial;
  private sun!: THREE.DirectionalLight;
  private glider!: THREE.Group;
  private wing!: THREE.Object3D;
  private streaks: THREE.Mesh[] = [];
  private speedLines: THREE.Mesh[] = [];
  private trail: { m: THREE.Mesh; life: number }[] = [];
  private crystal!: THREE.Mesh;
  private waterfalls: THREE.Mesh[] = [];
  private clouds: THREE.Object3D[] = [];
  private ui = {} as { words: HTMLDivElement; bars: HTMLDivElement[]; fade: HTMLDivElement; menu: HTMLDivElement; title: HTMLDivElement };

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.fog = new THREE.Fog(0xcfe4f8, 300, 1600);
    this.scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x6a7a9a, 1.3));
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
    this.sun.position.set(-200, 300, 600);
    this.scene.add(this.sun);
    this.buildWorld();
    this.buildUi();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("keydown", (e) => { if (e.code === "Escape" && this.playing) this.end(); });
    this.resize();
    this.showStart();
    requestAnimationFrame(() => this.frame());
  }

  // --- The world ---
  private island(x: number, y: number, z: number, r: number, parent: THREE.Group, trees = true) {
    const rock = toon(0x8a6a4a), dark = toon(0x6a5040);
    put(new THREE.CylinderGeometry(r, r * 0.92, 3, 14), toon(0x6ab84a), x, y, z, parent);
    put(new THREE.ConeGeometry(r * 0.95, r * 1.4, 14), rock, x, y - 1.5 - r * 0.7, z, parent).rotation.x = Math.PI;
    for (let i = 0; i < 5; i++) {
      const a = rnd(0, Math.PI * 2), d = rnd(0.2, 0.6) * r;
      put(new THREE.ConeGeometry(r * 0.25, r * 0.6, 7), dark, x + Math.cos(a) * d, y - r * 1.2 - rnd(0, r * 0.4), z + Math.sin(a) * d, parent).rotation.x = Math.PI;
    }
    if (!trees) return;
    for (let i = 0; i < r / 3; i++) {
      const a = rnd(0, Math.PI * 2), d = rnd(0, 0.8) * r;
      const tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d, h = rnd(3, 6);
      put(new THREE.CylinderGeometry(0.5, 0.7, h, 6), toon(0x6a4a2a), tx, y + 1.5 + h / 2, tz, parent);
      put(new THREE.SphereGeometry(rnd(2.5, 4), 8, 6), toon(rnd(0, 1) < 0.5 ? 0x3a9a3a : 0x5ab84a), tx, y + 2 + h, tz, parent);
    }
    for (let i = 0; i < r / 8; i++) {
      const a = rnd(0, Math.PI * 2), d = rnd(0, 0.85) * r;
      put(new THREE.DodecahedronGeometry(rnd(0.8, 1.8)), toon(0x9a9a98), x + Math.cos(a) * d, y + 2, z + Math.sin(a) * d, parent);
    }
  }
  private buildWorld() {
    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x2a6ad8) }, bottom: { value: new THREE.Color(0xcfe4f8) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.4 + 0.1, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.7)), 1.0); }",
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), this.sky));
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(60, 16, 12), glow(0xfff4c0));
    sunBall.position.set(-300, 400, 2600);
    this.scene.add(sunBall);
    const world = new THREE.Group();
    // Island A, where the glider jumps from.
    this.island(0, 60, 0, 30, world);
    // A little wooden jump platform at the edge.
    put(new THREE.BoxGeometry(5, 0.6, 8), toon(0xa87a4a), 0, 61.8, 26, world);
    // Island B, with waterfalls and a secret crystal.
    this.island(165, 70, 320, 36, world);
    // Island C, the big one with a castle at the end.
    this.island(-40, 140, 840, 55, world, false);
    const wall = toon(0xe8e0d0), roof = toon(0x5a3ad8);
    for (const [dx, dz, h] of [[0, 0, 40], [-14, -10, 26], [14, -10, 26], [-14, 12, 22], [14, 12, 22]]) {
      put(new THREE.CylinderGeometry(4, 4.5, h, 10), wall, -40 + dx, 141.5 + h / 2, 840 + dz, world);
      put(new THREE.ConeGeometry(5.5, 10, 10), roof, -40 + dx, 141.5 + h + 5, 840 + dz, world);
    }
    put(new THREE.BoxGeometry(30, 14, 24), wall, -40, 148.5, 840, world);
    // Lots of other islands far away.
    for (let i = 0; i < 40; i++) {
      const x = rnd(-700, 700), z = rnd(-300, 1400), y = rnd(30, 220);
      const near = [[0, 0], [165, 320], [-40, 840]].some(([a, b]) => Math.hypot(x - a, z - b) < 120);
      if (near || Math.abs(x - 30) < 60) continue;
      this.island(x, y, z, rnd(8, 26), world);
    }
    this.scene.add(bake(world));
    // Waterfalls pouring off island B.
    for (const [dx, dz] of [[34, 6], [30, -16]]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(6, 90), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
      w.position.set(165 + dx, 70 - 44, 320 + dz);
      w.rotation.y = Math.PI / 2;
      this.scene.add(w);
      this.waterfalls.push(w);
    }
    this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(3), glow(0x8affe8, 0.9));
    this.crystal.position.set(160, 77, 318);
    this.crystal.scale.set(1, 1.7, 1);
    this.scene.add(this.crystal);
    // Fluffy clouds below and around.
    const cloudMat = toon(0xffffff);
    for (let i = 0; i < 90; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 5; j++) put(new THREE.SphereGeometry(rnd(10, 22), 10, 8), cloudMat, rnd(-25, 25), rnd(-4, 6), rnd(-15, 15), c);
      c.position.set(rnd(-900, 900), rnd(-10, 35), rnd(-500, 1500));
      c.scale.y = 0.55;
      this.scene.add(c);
      this.clouds.push(c);
    }
    // Wind rings to fly through.
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (const rt of RING_TIMES) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 0.6, 8, 32), glow(0xffd23a, 0.9));
      flightAt(rt, p);
      flightAt(rt + 0.1, q);
      ring.position.copy(p);
      ring.lookAt(q);
      this.scene.add(ring);
    }
    // Wind streaks in the updraft.
    for (let i = 0; i < 70; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.25, rnd(4, 9), 0.25), glow(0xffffff, 0.5));
      s.position.set(100 + rnd(-14, 14), rnd(20, 110), 205 + rnd(-14, 14));
      this.scene.add(s);
      this.streaks.push(s);
    }
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, rnd(4, 8)), glow(0xffffff, 0.6));
      s.visible = false;
      this.scene.add(s);
      this.speedLines.push(s);
    }
    this.glider = this.buildGlider();
    this.scene.add(this.glider);
  }
  private buildGlider(): THREE.Group {
    const g = new THREE.Group();
    const suit = toon(0x2a5ad8), skin = toon(0xf2c8a0);
    const body = new THREE.Group();
    g.add(body);
    put(new THREE.CapsuleGeometry(0.45, 1.2, 4, 8), suit, 0, 0, 0, body).rotation.x = Math.PI / 2;
    put(new THREE.SphereGeometry(0.42, 10, 8), skin, 0, 0.15, 1.1, body);
    put(new THREE.SphereGeometry(0.44, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xd8283a), 0, 0.2, 1.1, body);
    put(new THREE.BoxGeometry(0.6, 0.18, 0.1), glow(0x8ae8ff), 0, 0.22, 1.48, body);
    for (const s of [-1, 1]) put(new THREE.CapsuleGeometry(0.15, 1, 3, 6), suit, s * 0.25, -0.1, -1.1, body).rotation.x = Math.PI / 2;
    // The big glider wing.
    this.wing = new THREE.Group();
    this.wing.position.y = 0.9;
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.8);
    shape.lineTo(4.5, -0.8);
    shape.lineTo(0, -0.2);
    shape.lineTo(-4.5, -0.8);
    shape.closePath();
    const wGeo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    put(wGeo, toon(0xffa020, { side: THREE.DoubleSide }), 0, 0, 0, this.wing);
    put(new THREE.BoxGeometry(9, 0.1, 0.12), toon(0x3a3a3a), 0, -0.05, 0.6, this.wing);
    put(new THREE.BoxGeometry(0.12, 0.1, 2.6), toon(0x3a3a3a), 0, -0.05, 0.5, this.wing);
    for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 4), toon(0x3a3a3a), s * 0.3, -0.5, 0.2, this.wing);
    g.add(this.wing);
    return g;
  }

  // --- Screens ---
  private div(style: Partial<CSSStyleDeclaration>, parent: HTMLElement = document.body, html = ""): HTMLDivElement {
    const d = document.createElement("div");
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", ...style });
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }
  private button(label: string, color: string, parent: HTMLElement, onClick: () => void) {
    const b = document.createElement("button");
    b.innerHTML = label;
    Object.assign(b.style, { fontFamily: "inherit", fontSize: "24px", fontWeight: "900", color: "#fff", background: color, border: "3px solid #fff", borderRadius: "14px", padding: "12px 24px", cursor: "pointer", boxShadow: "0 4px 10px rgba(0,0,0,0.3)", textShadow: "0 1px 3px #000" });
    b.onclick = () => onClick();
    parent.appendChild(b);
  }
  private buildUi() {
    this.ui.bars = [0, 1].map((i) => this.div({ position: "fixed", left: "0", right: "0", height: "0", background: "#000", [i ? "bottom" : "top"]: "0", transition: "height 1s", zIndex: "2" }));
    this.ui.fade = this.div({ position: "fixed", inset: "0", background: "#000", opacity: "0", pointerEvents: "none", zIndex: "3" });
    this.ui.words = this.div({ position: "fixed", left: "0", right: "0", top: "50%", transform: "translateY(-50%)", textAlign: "center", fontWeight: "900", textShadow: "0 3px 12px rgba(0,0,0,0.6)", opacity: "0", pointerEvents: "none", zIndex: "4", letterSpacing: "2px" });
    this.ui.title = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px", pointerEvents: "none", zIndex: "4", textAlign: "center" });
    this.ui.title.innerHTML = `<div style="font-size:min(12vw,96px);font-weight:900;text-shadow:0 5px 0 #d86a20,0 10px 24px rgba(0,0,0,0.6)">🪂 SKY ISLAND<br>GLIDER</div><div id="soon" style="font-size:30px;font-weight:900;text-shadow:0 2px 8px #000;opacity:0;transition:opacity 1s">Coming soon to Pixel Game</div>`;
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "rgba(10,20,40,0.55)", zIndex: "5", textAlign: "center" });
  }
  private showStart() {
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.div({ fontSize: "54px", fontWeight: "900", textShadow: "0 4px 0 #d86a20, 0 8px 16px rgba(0,0,0,0.5)" }, m, "🎬 Sky Island Glider");
    this.div({ fontSize: "22px" }, m, "The official trailer · 1 minute · 🔊 turn your sound on!");
    this.button("▶ Play trailer", "#d8483a", m, () => this.play());
    this.button("⬅ All games", "#4a6a8a", m, () => (location.search = ""));
  }
  private play() {
    this.ui.menu.style.display = "none";
    this.ui.title.style.display = "none";
    (this.ui.title.querySelector("#soon") as HTMLElement).style.opacity = "0";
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
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.div({ fontSize: "48px", fontWeight: "900" }, m, "🪂 Sky Island Glider");
    this.div({ fontSize: "22px" }, m, "Coming soon!");
    this.button("🔁 Watch again", "#d8483a", m, () => this.play());
    this.button("⬅ All games", "#4a6a8a", m, () => (location.search = ""));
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
    const beat = 0.5; // 120 beats a minute
    const note = (f: number, at: number, dur: number, type: OscillatorType, vol: number) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.02);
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
    // C, G, A minor, F chords, over and over.
    const chords = [[261.6, 329.6, 392], [196, 246.9, 293.7], [220, 261.6, 329.6], [174.6, 220, 261.6]];
    for (let bar = 0; bar * 4 * beat < LENGTH - 2; bar++) {
      const at = bar * 4 * beat;
      const ch = chords[bar % 4];
      const loud = at > 44 ? 1.4 : at > 12 ? 1 : 0.6;
      // Soft pad.
      for (const f of ch) note(f, at, 4 * beat, "sine", 0.03 * loud);
      if (at >= 6) note(ch[0] / 2, at, 4 * beat * 0.9, "triangle", 0.09 * loud);
      // Sparkly notes going up.
      if (at >= 12) for (let i = 0; i < 8; i++) note(ch[i % 3] * (i >= 4 ? 4 : 2), at + i * beat / 2, beat / 2, "triangle", 0.035 * loud);
      // Drums once the glider jumps.
      if (at >= 12 && at < 52) for (let b = 0; b < 4; b++) {
        drum(at + b * beat, 0.5 * loud, 180, 0.25);
        if (b % 2) drum(at + b * beat, 0.25 * loud, 3000, 0.15);
        drum(at + b * beat + beat / 2, 0.08 * loud, 8000, 0.05);
      }
    }
    // A big hit on the title.
    for (const f of [130.8, 261.6, 329.6, 392, 523.3]) note(f, 52, 5, "sawtooth", 0.035);
    drum(52, 0.9, 120, 1.5);
    // A whoosh when the glider jumps.
    drum(12, 0.4, 1200, 1.2);
  }
  private stopMusic() {
    if (!this.music || !this.audio) return;
    const g = this.music;
    g.gain.setTargetAtTime(0, this.audio.currentTime, 0.2);
    setTimeout(() => g.disconnect(), 800);
    this.music = null;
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
    this.direct(this.playing ? this.t : 8 + (now / 1000) % 4, dt);
    this.renderer.render(this.scene, this.camera);
  }
  private direct(t: number, dt: number) {
    const pos = new THREE.Vector3(), ahead = new THREE.Vector3(), before = new THREE.Vector3();
    flightAt(t, pos);
    flightAt(t + 0.15, ahead);
    flightAt(t - 0.15, before);
    const vel = ahead.clone().sub(before);
    const fwd = vel.lengthSq() > 0.001 ? vel.clone().normalize() : new THREE.Vector3(0, 0, 1);
    // Tilt into turns.
    const turn = new THREE.Vector3().subVectors(ahead, pos).normalize().cross(new THREE.Vector3().subVectors(pos, before).normalize()).y;
    const g = this.glider;
    g.position.copy(pos);
    if (t < 12) {
      // Standing on the jump platform, wing up.
      g.position.y = 63.5;
      g.rotation.set(0, 0, 0);
      g.children[0].rotation.x = -1.3;
      this.wing.rotation.x = -1.2;
      this.wing.position.set(0, 1.6, -0.6);
    } else {
      g.children[0].rotation.x = 0;
      this.wing.rotation.x = 0;
      this.wing.position.set(0, 0.9, 0);
      g.lookAt(pos.clone().add(fwd));
      let roll = THREE.MathUtils.clamp(-turn * 60, -0.8, 0.8);
      roll += smooth(37, 39, t) * Math.PI * 2; // a barrel roll!
      g.rotateZ(roll);
      // Trails from the wing tips.
      if (this.playing && t > 12.3 && this.trail.length < 120) for (const s of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 4, 3), glow(0xffffff, 0.7));
        m.position.copy(g.localToWorld(new THREE.Vector3(s * 4.4, 0.9, -0.6)));
        this.scene.add(m);
        this.trail.push({ m, life: 1.2 });
      }
    }
    for (const p of [...this.trail]) {
      p.life -= dt;
      p.m.scale.setScalar(Math.max(0.01, p.life));
      if (p.life <= 0) { this.scene.remove(p.m); this.trail.splice(this.trail.indexOf(p), 1); }
    }
    // Moving things.
    const now = performance.now() / 1000;
    for (const s of this.streaks) { s.position.y += dt * 40; if (s.position.y > 120) s.position.y = 20; }
    for (const w of this.waterfalls) (w.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(now * 6 + w.position.z) * 0.1;
    this.crystal.rotation.y += dt * 1.5;
    this.crystal.position.y = 79 + Math.sin(now * 2) * 0.8;
    for (const [i, c] of this.clouds.entries()) c.position.x += dt * (2 + (i % 3));
    const fast = t > 35 && t < 44;
    for (const s of this.speedLines) {
      s.visible = fast && this.playing;
      if (!s.visible) continue;
      if (s.position.distanceTo(pos) > 30 || Math.random() < 0.02) s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 30)).addScaledVector(fwd, 20);
      s.lookAt(s.position.clone().add(fwd));
      s.position.addScaledVector(fwd, -dt * 60);
    }
    // Sunset at the end.
    const dusk = smooth(40, 52, t);
    this.sky.uniforms.top.value.setHex(0x2a6ad8).lerp(new THREE.Color(0x4a2a8a), dusk);
    this.sky.uniforms.bottom.value.setHex(0xcfe4f8).lerp(new THREE.Color(0xffa060), dusk);
    (this.scene.fog as THREE.Fog).color.copy(this.sky.uniforms.bottom.value);
    this.sun.color.setHex(0xfff0d8).lerp(new THREE.Color(0xff9a50), dusk);
    // Camera shots.
    const cam = this.camera;
    const look = new THREE.Vector3();
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
    if (t < 6) {
      // Gliding over the clouds toward the first island.
      const u = t / 6;
      cam.position.set(-60 + u * 40, 40 + u * 20, -260 + u * 120);
      look.set(0, 60 - (1 - u) * 15, 0);
    } else if (t < 12) {
      // Circling the island, the glider waiting on the edge.
      const a = -0.6 + (t - 6) * 0.15;
      cam.position.set(Math.sin(a) * 70, 75 - (t - 6) * 1.5, 26 + Math.cos(a) * 70);
      look.set(0, 63 + (t - 6) * 0.2, 20);
    } else if (t < 20) {
      // Chase from behind.
      cam.position.copy(pos).addScaledVector(fwd, -14 + smooth(12, 13, t) * 2).add(new THREE.Vector3(0, 4, 0));
      look.copy(pos).addScaledVector(fwd, 10);
    } else if (t < 28) {
      // Tracking from the side, then looking up as the wind lifts them.
      cam.position.copy(pos).addScaledVector(side, 22).add(new THREE.Vector3(0, t > 24 ? -6 : 2, 0));
      look.copy(pos);
    } else if (t < 36) {
      // A wide shot from the waterfall island.
      cam.position.set(190, 82, 345);
      look.copy(pos).lerp(this.crystal.position, 1 - smooth(29, 32, t));
    } else if (t < 44) {
      // Close and fast.
      cam.position.copy(pos).addScaledVector(fwd, -8).addScaledVector(side, Math.sin(t) * 3).add(new THREE.Vector3(0, 1.5, 0));
      look.copy(pos).addScaledVector(fwd, 12);
    } else if (t < 52) {
      // From below, flying into the sunset toward the castle.
      cam.position.copy(pos).addScaledVector(fwd, -20).add(new THREE.Vector3(0, -6, 0));
      look.copy(pos).lerp(new THREE.Vector3(-40, 160, 840), smooth(46, 51, t));
    } else {
      // The big title.
      cam.position.set(-40 + 70, 175, 760);
      look.set(-40, 160, 840);
    }
    cam.lookAt(look);
    cam.fov = fast ? 68 : 55;
    cam.updateProjectionMatrix();
    if (!this.playing) return;
    // Words on screen.
    const w = WORDS.find((x) => t >= x.at && t < x.end);
    const el = this.ui.words;
    if (w) {
      if (el.dataset.text !== w.text) {
        el.dataset.text = w.text;
        el.textContent = w.text;
        el.style.fontSize = w.big ? "min(11vw,88px)" : "min(6vw,46px)";
      }
      el.style.opacity = String(Math.min(smooth(w.at, w.at + 0.6, t), 1 - smooth(w.end - 0.6, w.end, t)));
    } else el.style.opacity = "0";
    // Fade from black at the start, flashes between shots, and the title at the end.
    const cuts = [6, 12, 20, 28, 36, 44, 52];
    let fade = 1 - smooth(0, 1.5, t);
    for (const c of cuts) fade = Math.max(fade, 1 - Math.abs(t - c) / 0.25);
    this.ui.fade.style.opacity = String(Math.max(0, Math.min(1, fade)) * (t < 2 ? 1 : 0.6));
    this.ui.fade.style.background = t < 2 ? "#000" : "#fff";
    const showTitle = t >= 52;
    this.ui.title.style.display = showTitle ? "flex" : "none";
    if (showTitle) (this.ui.title.querySelector("#soon") as HTMLElement).style.opacity = t > 54 ? "1" : "0";
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
