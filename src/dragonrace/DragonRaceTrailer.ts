// Dragon Racing: the trailer. A one-minute 3D movie of dragons racing through canyons and volcanoes.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";
import { bake } from "../dragon/models";

const LENGTH = 60; // seconds
const GO = 10; // when the race starts

// The race track, as [time, x, y, z]. A smooth curve goes through all of them.
const TRACK: [number, number, number, number][] = [
  [0, 0, 20, 0], [10, 0, 20, 0], [13, 0, 18, 60], [16, 25, 14, 140], [19, -20, 16, 230], [22, 10, 22, 320],
  [25, 40, 30, 400], [28, 80, 35, 470], [31, 130, 40, 530], [34, 180, 45, 590], [37, 210, 50, 660], [40, 190, 45, 730],
  [43, 140, 38, 790], [46, 90, 30, 840], [49, 60, 25, 890], [52, 50, 25, 940], [56, 45, 25, 990], [64, 40, 25, 1080],
];
const WORDS: { at: number; end: number; text: string; big?: boolean }[] = [
  { at: 1, end: 4.6, text: "In a land of fire and stone..." },
  { at: 5.2, end: 7, text: "...the fastest dragons race." },
  { at: 7.2, end: 7.9, text: "3", big: true },
  { at: 8.2, end: 8.9, text: "2", big: true },
  { at: 9.2, end: 9.9, text: "1", big: true },
  { at: 10, end: 11.8, text: "GO!", big: true },
  { at: 12.5, end: 17, text: "Race through deep canyons." },
  { at: 19, end: 24.5, text: "Dodge falling rocks!", big: true },
  { at: 27, end: 31.5, text: "Breathe fire to BOOST! 🔥", big: true },
  { at: 35, end: 40.5, text: "Fly past erupting volcanoes." },
  { at: 43, end: 49, text: "Only one dragon can win..." },
];
const CUTS = [5, 10, 18, 26, 34, 42, 50];

function trackAt(t: number, out: THREE.Vector3): THREE.Vector3 {
  const P = TRACK;
  let i = 0;
  while (i < P.length - 2 && t > P[i + 1][0]) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
  const u = THREE.MathUtils.clamp((t - p1[0]) / (p2[0] - p1[0]), 0, 1);
  const u2 = u * u, u3 = u2 * u;
  const c = (a: number, b: number, cc: number, d: number) => 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u2 + (-a + 3 * b - 3 * cc + d) * u3);
  return out.set(c(p0[1], p1[1], p2[1], p3[1]), c(p0[2], p1[2], p2[2], p3[2]), c(p0[3], p1[3], p2[3], p3[3]));
}
const smooth = (a: number, b: number, t: number) => { const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
let seed = 11;
const rnd = (a: number, b: number) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };

function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

interface Racer { g: THREE.Group; wings: THREE.Object3D[]; tail: THREE.Object3D; side: (t: number) => number; lag: (t: number) => number; pos: THREE.Vector3; fwd: THREE.Vector3 }
interface Bit { m: THREE.Mesh; vel: THREE.Vector3; life: number; grow: number; fall: boolean }

const FIRE_MATS = [glow(0xffe040, 0.95), glow(0xff8a2a, 0.9), glow(0xff3a1a, 0.85)];
const SMOKE_MAT = glow(0x4a4040, 0.55);
const BIT_GEO = new THREE.SphereGeometry(1, 6, 4);

export class DragonRaceTrailer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(58, 1, 0.5, 4000);
  private audio: AudioContext | null = null;
  private music: GainNode | null = null;
  private playing = false;
  private t = 0;
  private last = performance.now();
  private racers: Racer[] = [];
  private bits: Bit[] = [];
  private rocks: { m: THREE.Mesh; vel: THREE.Vector3; spin: THREE.Vector3; at: number }[] = [];
  private speedLines: THREE.Mesh[] = [];
  private crater = new THREE.Vector3(340, 125, 650);
  private lavaMat!: THREE.MeshBasicMaterial;
  private ui = {} as { words: HTMLDivElement; bars: HTMLDivElement[]; fade: HTMLDivElement; menu: HTMLDivElement; title: HTMLDivElement };

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    this.scene.fog = new THREE.Fog(0xe8a070, 200, 1300);
    this.scene.add(new THREE.HemisphereLight(0xffe0c0, 0x6a3a2a, 1.3));
    const sun = new THREE.DirectionalLight(0xffc890, 2.4);
    sun.position.set(-300, 250, 500);
    this.scene.add(sun);
    const lavaLight = new THREE.PointLight(0xff5a1a, 3, 400, 1);
    lavaLight.position.set(300, 60, 640);
    this.scene.add(lavaLight);
    this.buildWorld();
    this.buildUi();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("keydown", (e) => { if (e.code === "Escape" && this.playing) this.end(); });
    this.resize();
    this.showStart();
    requestAnimationFrame(() => this.frame());
  }

  // --- The world ---
  private buildWorld() {
    const sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x5a3a8a) }, bottom: { value: new THREE.Color(0xffb070) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6 + 0.05, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.7)), 1.0); }",
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), sky));
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 12), glow(0xffe8b0));
    sunBall.position.set(-200, 160, 2700);
    this.scene.add(sunBall);
    const world = new THREE.Group();
    put(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), toon(0xc8885a), 0, 0, 500, world);
    // Canyon walls along the first part of the track.
    const rockCols = [0xb8683a, 0xa85a32, 0xc87848, 0x985030];
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let t = GO - 2; t < 27; t += 0.35) {
      trackAt(t, p);
      trackAt(t + 0.2, q);
      const dir = q.clone().sub(p).setY(0).normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      for (const s of [-1, 1]) {
        const gap = rnd(28, 40);
        const h = rnd(45, 95);
        const x = p.x + side.x * s * gap, z = p.z + side.z * s * gap;
        // Stacked layers make it look like a real canyon.
        let y = 0;
        while (y < h) {
          const lh = rnd(6, 14), w = rnd(14, 22) * (1 - y / h * 0.3);
          put(new THREE.BoxGeometry(w, lh, rnd(10, 16)), toon(rockCols[Math.floor(rnd(0, 4))]), x + side.x * s * rnd(0, 4), y + lh / 2, z, world).rotation.y = rnd(-0.3, 0.3);
          y += lh;
        }
      }
    }
    // Big rock pillars out in the desert.
    for (let i = 0; i < 60; i++) {
      const x = rnd(-700, 900), z = rnd(-300, 1500);
      trackAt(Math.min(56, Math.max(0, (z / 1000) * 52)), p);
      if (Math.abs(x - p.x) < 90) continue;
      const h = rnd(30, 120), w = rnd(12, 30);
      put(new THREE.CylinderGeometry(w * 0.7, w, h, 7), toon(rockCols[i % 4]), x, h / 2, z, world);
      put(new THREE.CylinderGeometry(w * 0.85, w * 0.7, 6, 7), toon(0x8a4a2a), x, h + 3, z, world);
    }
    // The volcano.
    const vx = 340, vz = 650;
    put(new THREE.ConeGeometry(150, 125, 20, 1, true), toon(0x4a3030), vx, 62, vz, world);
    put(new THREE.CylinderGeometry(22, 22, 2, 20), glow(0xff6a1a), vx, 120, vz, world);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      put(new THREE.BoxGeometry(5, 0.5, 120), glow(0xff5a1a, 0.9), vx + Math.sin(a) * 70, 62, vz + Math.cos(a) * 70, world).rotation.set(-0.85 * Math.cos(a), a, 0);
    }
    // The start gate and the finish arch.
    const banner = (at: number, color: number, text: boolean) => {
      trackAt(at, p);
      trackAt(at + 0.2, q);
      const dir = q.clone().sub(p).setY(0).normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      const a = Math.atan2(dir.x, dir.z);
      for (const s of [-1, 1]) put(new THREE.CylinderGeometry(2.5, 3, p.y + 18, 8), toon(0x6a4a3a), p.x + side.x * s * 26, (p.y + 18) / 2, p.z + side.z * s * 26, world);
      const top = put(new THREE.BoxGeometry(56, 6, 2), toon(color), p.x, p.y + 15, p.z, world);
      top.rotation.y = a;
      if (text) for (let i = 0; i < 14; i++) {
        const sq = put(new THREE.BoxGeometry(2, 2, 2.2), toon(i % 2 ? 0x111111 : 0xffffff), 0, 0, 0, world);
        sq.position.set(p.x + side.x * (i - 6.5) * 2, p.y + 15 + (i % 2 ? 1 : -1), p.z + side.z * (i - 6.5) * 2);
        sq.rotation.y = a;
      }
      for (const s of [-1, 1]) put(new THREE.SphereGeometry(2, 8, 6), glow(0xffd23a), p.x + side.x * s * 26, p.y + 19.5, p.z + side.z * s * 26, world);
    };
    banner(0.01, 0xd8283a, false);
    banner(50, 0xffffff, true);
    this.scene.add(bake(world));
    // A lava river in the valley by the volcano.
    this.lavaMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a });
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(40, 700).rotateX(-Math.PI / 2), this.lavaMat);
    lava.position.set(150, 0.3, 650);
    lava.rotation.y = 0.4;
    this.scene.add(lava);
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 7), glow(0xffffff, 0.6));
      s.visible = false;
      this.scene.add(s);
      this.speedLines.push(s);
    }
    // The three racing dragons.
    this.racers = [
      this.makeRacer(0xd8283a, 0xffd23a, () => 0, () => 0),
      this.makeRacer(0x2a6ad8, 0x8ae8ff, (t) => 9 + Math.sin(t * 0.4) * 3, (t) => (t < 30 ? 0.35 + Math.sin(t * 0.5) * 0.4 : 0.6 - smooth(27, 32, t) * 0.9 + smooth(42, 49, t) * 0.4)),
      this.makeRacer(0x3aa84a, 0xd8f05a, (t) => -9 - Math.sin(t * 0.33) * 3, (t) => -0.2 + Math.sin(t * 0.27 + 1) * 0.5 - smooth(27, 31, t) * 0.4 + smooth(42, 49, t) * 0.55),
    ];
  }
  private makeRacer(body: number, belly: number, side: (t: number) => number, lag: (t: number) => number): Racer {
    const g = new THREE.Group();
    const B = toon(body), L = toon(belly), horn = toon(0xf0e0c0);
    const torso = new THREE.Group();
    put(new THREE.CapsuleGeometry(1.4, 3.5, 4, 10), B, 0, 0, 0, torso).rotation.x = Math.PI / 2;
    put(new THREE.CapsuleGeometry(1.1, 3, 4, 8), L, 0, -0.5, 0.2, torso).rotation.x = Math.PI / 2;
    // Neck and head.
    put(new THREE.CapsuleGeometry(0.7, 2.4, 4, 8), B, 0, 0.9, 3.3, torso).rotation.x = Math.PI / 2 - 0.5;
    put(new THREE.BoxGeometry(1.6, 1.3, 2.6), B, 0, 1.8, 5.2, torso);
    put(new THREE.BoxGeometry(1.2, 0.7, 1.4), B, 0, 1.4, 6.6, torso);
    for (const s of [-1, 1]) {
      put(new THREE.ConeGeometry(0.25, 1.6, 6), horn, s * 0.55, 2.8, 4.6, torso).rotation.x = -0.9;
      put(new THREE.SphereGeometry(0.2, 6, 4), glow(0xffe040), s * 0.6, 2.05, 6, torso);
      for (const z of [-1.4, 1.4]) put(new THREE.CapsuleGeometry(0.35, 1, 3, 6), B, s * 1, -1.6, z, torso);
    }
    for (let i = 0; i < 4; i++) put(new THREE.ConeGeometry(0.4, 1, 4), L, 0, 1.5, 2 - i * 1.3, torso);
    const baked = bake(torso);
    g.add(baked);
    const tail = new THREE.Group();
    tail.position.set(0, 0, -2.6);
    const tailGeo = new THREE.ConeGeometry(0.9, 6, 8).rotateX(-Math.PI / 2).translate(0, 0, -3);
    put(tailGeo, B, 0, 0, 0, tail);
    put(new THREE.ConeGeometry(0.9, 1.4, 3), L, 0, 0, -6.2, tail).rotation.x = -Math.PI / 2;
    g.add(tail);
    const wings: THREE.Object3D[] = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(s * 1.1, 0.9, 0.4);
      const shape = new THREE.Shape();
      shape.moveTo(0, 1.5);
      shape.lineTo(s * 8, 0.5);
      shape.lineTo(s * 6.5, -2);
      shape.lineTo(s * 3.5, -1.2);
      shape.lineTo(0, -1.8);
      shape.closePath();
      put(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), toon(belly, { side: THREE.DoubleSide }), 0, 0, 0, w);
      put(new THREE.BoxGeometry(8, 0.3, 0.3).translate(s * 4, 0, 0), B, 0, 0.1, -1.2, w).rotation.y = s * 0.1;
      g.add(w);
      wings.push(w);
    }
    g.scale.setScalar(0.9);
    this.scene.add(g);
    return { g, wings, tail, side, lag, pos: new THREE.Vector3(), fwd: new THREE.Vector3(0, 0, 1) };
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
    this.ui.words = this.div({ position: "fixed", left: "0", right: "0", top: "50%", transform: "translateY(-50%)", textAlign: "center", fontWeight: "900", textShadow: "0 3px 12px rgba(0,0,0,0.7)", opacity: "0", pointerEvents: "none", zIndex: "4", letterSpacing: "2px" });
    this.ui.title = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px", pointerEvents: "none", zIndex: "4", textAlign: "center" });
    this.ui.title.innerHTML = `<div style="font-size:min(13vw,104px);font-weight:900;text-shadow:0 5px 0 #a8201a,0 10px 24px rgba(0,0,0,0.6)">🐉 DRAGON<br>RACING</div><div id="soon" style="font-size:30px;font-weight:900;text-shadow:0 2px 8px #000;opacity:0;transition:opacity 1s">Coming soon to Pixel Game</div>`;
    this.ui.menu = this.div({ position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "rgba(40,15,10,0.55)", zIndex: "5", textAlign: "center" });
  }
  private showStart() {
    const m = this.ui.menu;
    m.innerHTML = "";
    m.style.display = "flex";
    this.div({ fontSize: "54px", fontWeight: "900", textShadow: "0 4px 0 #a8201a, 0 8px 16px rgba(0,0,0,0.5)" }, m, "🎬 Dragon Racing");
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
    for (const r of this.rocks) this.scene.remove(r.m);
    this.rocks = [];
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
    this.div({ fontSize: "48px", fontWeight: "900" }, m, "🐉 Dragon Racing");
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
    // Spooky slow part, then the countdown beeps.
    for (let i = 0; i < 4; i++) {
      note([110, 87.3, 130.8, 98][i], i * 1.75, 1.75, "sawtooth", 0.035);
      drum(i * 1.75, 0.6, 90, 1.2);
    }
    for (const at of [7.2, 8.2, 9.2]) note(440, at, 0.3, "square", 0.08);
    note(880, GO, 0.6, "square", 0.1);
    drum(GO, 1, 150, 1.5);
    // Fast racing music: A minor, F, C, G.
    const beat = 60 / 140;
    const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
    for (let bar = 0; GO + bar * 4 * beat < 50; bar++) {
      const at = GO + bar * 4 * beat;
      const ch = chords[bar % 4];
      const loud = at > 42 ? 1.3 : at > 26 ? 1.15 : 1;
      for (let i = 0; i < 8; i++) note(ch[0] / 2, at + i * beat / 2, beat / 2.2, "sawtooth", 0.05 * loud);
      for (const f of ch) note(f, at, 4 * beat, "triangle", 0.025 * loud);
      for (let i = 0; i < 8; i++) note(ch[[0, 1, 2, 1][i % 4]] * 2, at + i * beat / 2, beat / 2.5, "square", 0.02 * loud);
      for (let b = 0; b < 4; b++) {
        drum(at + b * beat, 0.6 * loud, 160, 0.25);
        if (b % 2) drum(at + b * beat, 0.3 * loud, 3500, 0.15);
        drum(at + b * beat + beat / 2, 0.1 * loud, 9000, 0.05);
      }
    }
    // Fire breath whoosh and the volcano rumble.
    drum(27, 0.6, 900, 3);
    drum(34, 0.9, 80, 4);
    // The big title hit.
    for (const f of [110, 220, 261.6, 329.6, 440]) note(f, 50, 5, "sawtooth", 0.035);
    drum(50, 1, 110, 2);
  }
  private stopMusic() {
    if (!this.music || !this.audio) return;
    const g = this.music;
    g.gain.setTargetAtTime(0, this.audio.currentTime, 0.2);
    setTimeout(() => g.disconnect(), 800);
    this.music = null;
  }

  // --- Effects ---
  private bit(at: THREE.Vector3, mat: THREE.Material, size: number, vel: THREE.Vector3, life: number, grow: number, fall = false) {
    if (this.bits.length > 500) return;
    const m = new THREE.Mesh(BIT_GEO, mat);
    m.position.copy(at);
    m.scale.setScalar(size);
    this.scene.add(m);
    this.bits.push({ m, vel, life, grow, fall });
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
    this.direct(this.playing ? this.t : 6 + (now / 1000) % 3, dt);
    this.renderer.render(this.scene, this.camera);
  }
  private placeRacer(r: Racer, t: number) {
    const rt = t < GO ? t : t + r.lag(t);
    const p = new THREE.Vector3(), ahead = new THREE.Vector3(), before = new THREE.Vector3();
    trackAt(Math.max(GO, rt), p);
    trackAt(Math.max(GO, rt) + 0.15, ahead);
    trackAt(Math.max(GO, rt) - 0.15, before);
    const fwd = ahead.clone().sub(before).normalize();
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
    p.addScaledVector(side, r.side(t));
    if (t < GO) p.y += Math.sin(t * 3 + r.side(t)) * 0.6 + 1;
    r.pos.copy(p);
    r.fwd.copy(t < GO ? new THREE.Vector3(0, 0, 1) : fwd);
    r.g.position.copy(p);
    r.g.lookAt(p.clone().add(r.fwd));
    const turn = new THREE.Vector3().subVectors(ahead, p).normalize().cross(new THREE.Vector3().subVectors(p, before).normalize()).y;
    r.g.rotateZ(THREE.MathUtils.clamp(-turn * 50, -0.7, 0.7));
    const flap = Math.sin(t * (t < GO ? 5 : 9) + r.side(0)) * 0.6;
    r.wings[0].rotation.z = flap;
    r.wings[1].rotation.z = -flap;
    r.tail.rotation.y = Math.sin(t * 3 + r.side(0)) * 0.3;
    r.tail.rotation.x = Math.sin(t * 2) * 0.15;
  }
  private direct(t: number, dt: number) {
    for (const r of this.racers) this.placeRacer(r, t);
    const me = this.racers[0];
    const pos = me.pos, fwd = me.fwd;
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
    const now = performance.now() / 1000;
    this.lavaMat.color.setHSL(0.05 + Math.sin(now * 2) * 0.01, 1, 0.5 + Math.sin(now * 3) * 0.05);
    if (this.playing) {
      // Fire breath boost.
      if (t > 27 && t < 31) for (let i = 0; i < 3; i++) {
        const mouth = me.g.localToWorld(new THREE.Vector3(0, 1.4, 7.4));
        this.bit(mouth, FIRE_MATS[Math.floor(Math.random() * 3)], rand(0.6, 1.2), fwd.clone().multiplyScalar(rand(25, 40)).add(new THREE.Vector3(rand(-3, 3), rand(-3, 3), rand(-3, 3))), rand(0.3, 0.6), 2);
      }
      // Falling rocks in the canyon.
      if (t > 18 && t < 25 && Math.random() < dt * 3) {
        const ahead = new THREE.Vector3();
        trackAt(t + rand(1.5, 2.5), ahead);
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(2, 4)), toon(0x985030));
        m.position.copy(ahead).add(new THREE.Vector3(rand(-15, 15), 45, rand(-5, 5)));
        this.scene.add(m);
        this.rocks.push({ m, vel: new THREE.Vector3(rand(-3, 3), -10, 0), spin: new THREE.Vector3(rand(-3, 3), rand(-3, 3), 0), at: t });
      }
      // The volcano erupting.
      if (t > 33 && t < 44) {
        if (Math.random() < dt * 25) this.bit(this.crater.clone().add(new THREE.Vector3(rand(-10, 10), 0, rand(-10, 10))), SMOKE_MAT, rand(5, 9), new THREE.Vector3(rand(-4, 4), rand(18, 30), rand(-4, 4)), 3, 0.6);
        if (Math.random() < dt * 12) this.bit(this.crater.clone(), FIRE_MATS[Math.floor(Math.random() * 3)], rand(1.5, 3), new THREE.Vector3(rand(-30, 30), rand(40, 70), rand(-30, 30)), 3, 0, true);
      }
    }
    for (const r of [...this.rocks]) {
      r.vel.y -= 25 * dt;
      r.m.position.addScaledVector(r.vel, dt);
      r.m.rotation.x += r.spin.x * dt;
      r.m.rotation.y += r.spin.y * dt;
      if (r.m.position.y < 0) {
        for (let i = 0; i < 6; i++) this.bit(r.m.position.clone(), SMOKE_MAT, rand(1.5, 3), new THREE.Vector3(rand(-6, 6), rand(2, 6), rand(-6, 6)), 1, 1.2);
        this.scene.remove(r.m);
        this.rocks.splice(this.rocks.indexOf(r), 1);
      }
    }
    const keep: Bit[] = [];
    for (const b of this.bits) {
      b.life -= dt;
      if (b.fall) b.vel.y -= 25 * dt;
      b.m.position.addScaledVector(b.vel, dt);
      b.vel.multiplyScalar(1 - dt * 0.8);
      if (b.grow) b.m.scale.multiplyScalar(Math.max(0.2, 1 + b.grow * dt));
      if (b.life <= 0) this.scene.remove(b.m);
      else keep.push(b);
    }
    this.bits = keep;
    const fast = this.playing && ((t > 26 && t < 34) || (t > 42 && t < 50));
    for (const s of this.speedLines) {
      s.visible = fast;
      if (!fast) continue;
      if (s.position.distanceTo(pos) > 30 || Math.random() < 0.02) s.position.copy(pos).add(new THREE.Vector3(rand(-15, 15), rand(-10, 10), rand(-15, 15))).addScaledVector(fwd, 20);
      s.lookAt(s.position.clone().add(fwd));
      s.position.addScaledVector(fwd, -dt * 70);
    }
    // Camera shots.
    const cam = this.camera;
    const look = new THREE.Vector3();
    if (t < 5) {
      // Low over the lava and the volcano.
      const u = t / 5;
      cam.position.set(150 + u * 30, 12 + u * 10, 380 + u * 90);
      look.set(340, 90, 650);
    } else if (t < GO) {
      // The three dragons at the starting line.
      const a = 0.5 - (t - 5) * 0.12;
      cam.position.set(Math.sin(a) * 34, 24 - (t - 5) * 0.6, 40 + Math.cos(a) * 10);
      look.set(0, 21, 0);
    } else if (t < 18) {
      // Chasing from behind as they zoom into the canyon.
      cam.position.copy(pos).addScaledVector(fwd, -22 + smooth(GO, 12, t) * 6).add(new THREE.Vector3(0, 6, 0));
      look.copy(pos).addScaledVector(fwd, 15);
    } else if (t < 26) {
      // From the side, looking up at the falling rocks.
      cam.position.copy(pos).addScaledVector(side, -18).addScaledVector(fwd, 6).add(new THREE.Vector3(0, -3, 0));
      look.copy(pos).add(new THREE.Vector3(0, 6, 0));
    } else if (t < 34) {
      // In front, so you see the fire breath coming at you.
      cam.position.copy(pos).addScaledVector(fwd, 30 - smooth(26, 34, t) * 8).add(new THREE.Vector3(0, 3, 0));
      look.copy(pos);
    } else if (t < 42) {
      // A wide shot with the volcano erupting behind them.
      cam.position.copy(pos).addScaledVector(side, 70).addScaledVector(fwd, -20).add(new THREE.Vector3(0, 10, 0));
      look.copy(pos).lerp(this.crater, 0.35);
    } else if (t < 50) {
      // Neck and neck to the finish.
      cam.position.copy(pos).addScaledVector(fwd, 16).add(new THREE.Vector3(0, 4, 0)).addScaledVector(side, Math.sin(t * 0.8) * 4);
      look.copy(pos);
    } else {
      // The title, with the dragons flying away through the finish.
      const fin = new THREE.Vector3();
      trackAt(50, fin);
      cam.position.copy(fin).add(new THREE.Vector3(-30, 6, -40));
      look.copy(fin).add(new THREE.Vector3(0, 12, 0));
    }
    cam.lookAt(look);
    cam.fov = fast ? 70 : 58;
    cam.updateProjectionMatrix();
    if (!this.playing) return;
    // Words on screen.
    const w = WORDS.find((x) => t >= x.at && t < x.end);
    const el = this.ui.words;
    if (w) {
      if (el.dataset.text !== w.text) {
        el.dataset.text = w.text;
        el.textContent = w.text;
        el.style.fontSize = w.text.length <= 3 ? "min(22vw,180px)" : w.big ? "min(9vw,80px)" : "min(6vw,46px)";
        el.style.color = w.text === "GO!" ? "#7aff5a" : "#fff";
      }
      el.style.opacity = String(Math.min(smooth(w.at, w.at + 0.3, t), 1 - smooth(w.end - 0.4, w.end, t)));
    } else el.style.opacity = "0";
    let fade = 1 - smooth(0, 1.5, t);
    for (const c of CUTS) fade = Math.max(fade, 1 - Math.abs(t - c) / 0.25);
    this.ui.fade.style.opacity = String(Math.max(0, Math.min(1, fade)) * (t < 2 ? 1 : 0.6));
    this.ui.fade.style.background = t < 2 ? "#000" : t > 26 && t < 27 ? "#ff8a2a" : "#fff";
    const showTitle = t >= 50;
    this.ui.title.style.display = showTitle ? "flex" : "none";
    if (showTitle) (this.ui.title.querySelector("#soon") as HTMLElement).style.opacity = t > 52.5 ? "1" : "0";
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
function rand(a: number, b: number) { return a + Math.random() * (b - a); }
