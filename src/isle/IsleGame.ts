// Dreamy Isle: build your own cozy island. Shape smooth hills and rivers, paint the ground,
// place houses, trees, farms and animals, then walk around it with your animal friends.

import * as THREE from "three";
import { glow } from "../sprout/look";
import { bake, CATEGORIES, ITEMS, PETS, type Category } from "./models";
import {
  buildAvatar, DEFAULT_LOOK, HAIR_COLORS, HAIR_STYLES, HATS, PANTS_COLORS, SHIRT_COLORS, SKIN_TONES, type AvatarLook, type AvatarRig,
} from "./avatar";

const SIZE = 384;
const N = 256;
const STEP = SIZE / N;
const SAVE_KEY = "dreamy-isle-v1";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

type Mode = "build" | "terrain" | "remove" | "walk" | "enjoy";
type Tool = "raise" | "lower" | "flatten" | "smooth" | "paint";

const PAINTS = [
  { name: "Grass", emoji: "🟩", color: 0x7cc850 },
  { name: "Meadow", emoji: "🌼", color: 0xa8dc6a },
  { name: "Forest", emoji: "🌲", color: 0x4f9a48 },
  { name: "Sand", emoji: "🏖️", color: 0xf0dca0 },
  { name: "Path", emoji: "🟫", color: 0xc8a070 },
  { name: "Stone", emoji: "🪨", color: 0xa8a8a0 },
  { name: "Snow", emoji: "❄️", color: 0xf4f8ff },
  { name: "Pink", emoji: "🌸", color: 0xf4b8d0 },
];

interface Placed {
  id: string;
  x: number;
  z: number;
  rot: number;
  mesh: THREE.Group;
  home?: { x: number; z: number };
  target?: { x: number; z: number };
  wait?: number;
  walk?: number;
  halo?: THREE.Sprite;
}

interface Pet { id: string; mesh: THREE.Group; x: number; z: number; facing: number; walk: number }

interface SaveData {
  v: 1 | 2;
  h: string;
  p: string;
  o: Array<[string, number, number, number]>;
  look?: AvatarLook;
  pets?: string[];
  me?: [number, number];
  time?: "auto" | "day" | "night";
}

const toB64 = (u8: Uint8Array) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));

export class IsleGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.1, 5000);
  private sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
  private hemi = new THREE.HemisphereLight(0xd8ecff, 0x6a7a5a, 1.0);
  private skyU = { top: { value: new THREE.Color(0x4a90d8) }, hor: { value: new THREE.Color(0xd8f0f8) }, night: { value: 0 } };
  private stars: THREE.Points;

  // The land.
  private heights = new Float32Array((N + 1) * (N + 1));
  private paint = new Uint8Array((N + 1) * (N + 1));
  private terrain: THREE.Mesh;
  private water: THREE.Mesh;
  private waterU = { uTime: { value: 0 }, uLight: { value: 1 } };

  // Things on the island.
  private placed: Placed[] = [];
  private ghost?: THREE.Group;
  private ghostId = "oak";
  private ghostRot = 0;
  private ring: THREE.Mesh;
  private hover?: Placed;

  // You and your friends.
  private look: AvatarLook = { ...DEFAULT_LOOK };
  private avatar: AvatarRig;
  private me = new THREE.Vector3(0, 0, 8);
  private meVel = new THREE.Vector3();
  private facing = Math.PI;
  private walkT = 0;
  private petIds: string[] = ["dog"];
  private pets: Pet[] = [];

  // Controls.
  private mode: Mode = "build";
  private tool: Tool = "raise";
  private paintIdx = 0;
  private brush = 5;
  private target = new THREE.Vector3(0, 0, 0);
  private yaw = 0.6;
  private pitch = 0.75;
  private dist = 70;
  private keys = new Set<string>();
  private mouse = new THREE.Vector2();
  private mouseDown = false;
  private rightDown = false;
  private lastMX = 0;
  private lastMY = 0;
  private hit?: THREE.Vector3;
  private flattenH = 0;
  private raycaster = new THREE.Raycaster();
  private terrainDirty = false;
  private dirtyLo = 0;
  private dirtyHi = N;
  private distGoal = 70;
  private history: Placed[] = [];
  private saveDirty = false;
  private cat: Category = "nature";
  private time = 0.35;
  private timeMode: "auto" | "day" | "night" = "auto";
  private now = 0;
  private last = performance.now();
  private ui: Record<string, HTMLElement> = {};

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";

    // Sky with stars at night.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(1500, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 top, hor; uniform float night; varying vec3 vP; void main(){ vec3 c = mix(hor, top, smoothstep(-0.02, 0.55, vP.y)); gl_FragColor = vec4(c, 1.0); }",
      }),
    );
    sky.name = "sky";
    sky.renderOrder = -10;
    this.scene.add(sky);
    const sp = new Float32Array(1500);
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * Math.PI * 2, y = Math.random() * 0.9 + 0.08, r = Math.sqrt(1 - y * y);
      sp.set([Math.cos(a) * r * 1200, y * 1200, Math.sin(a) * r * 1200], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    this.scene.add(this.stars);
    this.scene.fog = new THREE.Fog(0xd8f0f8, 300, 1300);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 450 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target, this.hemi);

    // Land and water.
    const tg = new THREE.PlaneGeometry(SIZE, SIZE, N, N);
    tg.rotateX(-Math.PI / 2);
    tg.setAttribute("color", new THREE.BufferAttribute(new Float32Array((N + 1) * (N + 1) * 3), 3));
    this.terrain = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.terrain.receiveShadow = true;
    tg.boundingBox = new THREE.Box3(new THREE.Vector3(-SIZE / 2, -10, -SIZE / 2), new THREE.Vector3(SIZE / 2, 46, SIZE / 2));
    tg.boundingSphere = tg.boundingBox.getBoundingSphere(new THREE.Sphere());
    this.scene.add(this.terrain);
    const wg = new THREE.PlaneGeometry(SIZE, SIZE, N, N);
    wg.rotateX(-Math.PI / 2);
    wg.setAttribute("aDepth", new THREE.BufferAttribute(new Float32Array((N + 1) * (N + 1)), 1));
    this.water = new THREE.Mesh(wg, this.waterMaterial());
    this.water.position.y = 0;
    this.scene.add(this.water);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ color: 0x2a6a9a }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.05;
    sea.name = "sea";
    this.scene.add(sea);

    const rg = new THREE.RingGeometry(0.92, 1, 48);
    rg.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(rg, glow(0xffffff, 0.8));
    this.ring.renderOrder = 5;
    this.scene.add(this.ring);

    this.avatar = buildAvatar(this.look);
    this.scene.add(this.avatar.root);

    if (!this.load()) this.newIsland();
    this.rebuildAvatar();
    this.rebuildPets();
    this.updateTerrain();
    this.buildUi();
    this.setMode("build");
    this.bindInput();
    window.addEventListener("resize", () => this.resize());
    this.resize();
    window.addEventListener("pagehide", () => this.save());
    setInterval(() => this.saveDirty && this.save(), 5000);
    requestAnimationFrame(() => this.frame());
  }

  // --- The land -------------------------------------------------------------------------------

  private idx(ix: number, iz: number) {
    return iz * (N + 1) + ix;
  }

  private heightAt(x: number, z: number) {
    const gx = clamp((x + SIZE / 2) / STEP, 0, N - 0.001), gz = clamp((z + SIZE / 2) / STEP, 0, N - 0.001);
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    const h = this.heights;
    const a = h[this.idx(ix, iz)], b = h[this.idx(ix + 1, iz)], c = h[this.idx(ix, iz + 1)], d = h[this.idx(ix + 1, iz + 1)];
    const inside = Math.abs(x) < SIZE / 2 && Math.abs(z) < SIZE / 2;
    return inside ? (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz : -6;
  }

  /** Make the big island's land: hills, a snowy mountain, a lake with a river, beaches and little islands. */
  private generate() {
    for (let iz = 0; iz <= N; iz++) for (let ix = 0; ix <= N; ix++) {
      const x = -SIZE / 2 + ix * STEP, z = -SIZE / 2 + iz * STEP, h = islandHeight(x, z);
      this.heights[this.idx(ix, iz)] = h;
      this.paint[this.idx(ix, iz)] = islandPaint(x, z, h);
    }
  }

  private clearThings() {
    for (const p of this.placed) this.scene.remove(p.mesh);
    this.placed = [];
    this.history = [];
  }

  /** A brand new island with a little home in the middle and nature all around. */
  private newIsland() {
    this.generate();
    this.clearThings();
    for (const [id, x, z, rot] of [["cottage", -2, -2, 0.3], ["oak", -10, 2, 0], ["cherry", 6, -10, 1], ["pine", -16, -16, 0], ["flowers", 2, 4, 0], ["sheep", -6, 6, 0], ["chicken", 4, 2, 0], ["duck", 14, -4, 0], ["fence", 3, 7, 0], ["lamp", 1, 1, 0]] as const) this.addThing(id, x, z, rot, false);
    this.scatter((x, z) => Math.hypot(x, z) < 30);
    this.me.set(0, 0, 8);
    this.me.y = this.heightAt(0, 8);
    this.markDirty(0, N);
    this.saveDirty = true;
  }

  /** Sprinkle trees, flowers, rocks and animals around the wild parts of the island. */
  private scatter(skip: (x: number, z: number) => boolean) {
    let seed = 1234567;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pts = this.placed.map((p) => [p.x, p.z]);
    let count = 0;
    for (let i = 0; i < 8000 && count < 180; i++) {
      const x = (rnd() - 0.5) * (SIZE - 12), z = (rnd() - 0.5) * (SIZE - 12), q = rnd();
      if (skip(x, z)) continue;
      const h = this.heightAt(x, z), pt = this.paint[this.idx(Math.round((x + SIZE / 2) / STEP), Math.round((z + SIZE / 2) / STEP))];
      let id: string | undefined;
      if (h < -0.8) id = q < 0.05 ? "lilypads" : q < 0.07 ? "duck" : undefined;
      else if (h < 0.15) id = undefined;
      else if (pt === 3) id = q < 0.14 ? "palm" : q < 0.18 ? "rock" : undefined;
      else if (h > 15) id = q < 0.12 ? "boulder" : undefined;
      else if (h > 8) id = q < 0.5 ? "pine" : q < 0.6 ? "rock" : q < 0.65 ? "boulder" : undefined;
      else if (pt === 2) id = q < 0.5 ? "pine" : q < 0.82 ? "oak" : q < 0.9 ? "mushrooms" : "bush";
      else if (pt === 7) id = q < 0.5 ? "cherry" : q < 0.7 ? "flowers" : undefined;
      else if (pt === 1) id = q < 0.18 ? "flowers" : q < 0.26 ? "sunflowers" : q < 0.32 ? "roses" : q < 0.38 ? "bush" : q < 0.43 ? "sheep" : q < 0.47 ? "bunny" : q < 0.5 ? "cow" : undefined;
      else id = q < 0.14 ? "oak" : q < 0.2 ? "autumn" : q < 0.24 ? "cherry" : q < 0.3 ? "bush" : q < 0.33 ? "berryBush" : q < 0.36 ? "rock" : q < 0.4 ? "flowers" : undefined;
      if (!id || !ITEMS[id] || !this.canPlace(id, x, z)) continue;
      if (pts.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 10)) continue;
      pts.push([x, z]);
      this.addThing(id, x, z, rnd() * Math.PI * 2, false);
      count++;
    }
  }

  private markDirty(lo: number, hi: number) {
    this.dirtyLo = Math.min(this.dirtyLo, Math.max(0, lo));
    this.dirtyHi = Math.max(this.dirtyHi, Math.min(N, hi));
    this.terrainDirty = true;
  }

  private updateTerrain() {
    const geo = this.terrain.geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    const nor = geo.attributes.normal as THREE.BufferAttribute;
    const depth = this.water.geometry.attributes.aDepth as THREE.BufferAttribute;
    const c = new THREE.Color(), sand = new THREE.Color(0xe8d49a), wet = new THREE.Color(0xa8946a), rock = new THREE.Color(0x9a988a);
    const H = this.heights, lo = Math.max(0, this.dirtyLo - 1), hi = Math.min(N, this.dirtyHi + 1);
    for (let iz = lo; iz <= hi; iz++) for (let ix = 0; ix <= N; ix++) {
      const i = this.idx(ix, iz), h = H[i];
      pos.setY(i, h);
      depth.setX(i, -h);
      const dx = (H[this.idx(Math.min(N, ix + 1), iz)] - H[this.idx(Math.max(0, ix - 1), iz)]) / (2 * STEP);
      const dz = (H[this.idx(ix, Math.min(N, iz + 1))] - H[this.idx(ix, Math.max(0, iz - 1))]) / (2 * STEP);
      const nl = Math.hypot(dx, 1, dz);
      nor.setXYZ(i, -dx / nl, 1 / nl, -dz / nl);
      c.set(PAINTS[this.paint[i]].color);
      // Little color speckles so it looks soft and natural.
      const n = Math.sin(ix * 12.9898 + iz * 78.233) * 43758.5453;
      c.offsetHSL(0, 0, ((n - Math.floor(n)) - 0.5) * 0.05);
      if (h < 0.5 && this.paint[i] !== 3) c.lerp(sand, smooth(0.5, 0.0, h));
      if (h < -0.2) c.lerp(wet, 0.6);
      const sl = Math.hypot(dx, dz);
      if (sl > 1.1) c.lerp(rock, Math.min(1, (sl - 1.1) * 1.5));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    for (const a of [pos, col, nor, depth]) {
      a.clearUpdateRanges();
      a.addUpdateRange(lo * (N + 1) * a.itemSize, (hi - lo + 1) * (N + 1) * a.itemSize);
      a.needsUpdate = true;
    }
    this.dirtyLo = N;
    this.dirtyHi = 0;
    this.terrainDirty = false;
  }

  private waterMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, this.waterU]),
      vertexShader: "attribute float aDepth; varying float vD; varying vec3 vW;\n" + THREE.ShaderChunk.fog_pars_vertex + `
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vD = aDepth; vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;` + THREE.ShaderChunk.fog_vertex + "}",
      fragmentShader: "uniform float uTime, uLight; varying float vD; varying vec3 vW;\n" + THREE.ShaderChunk.fog_pars_fragment + `
        void main(){
          if (vD < -0.3) discard;
          vec3 c = mix(vec3(0.45, 0.88, 0.82), vec3(0.24, 0.62, 0.78), smoothstep(0.0, 2.0, vD));
          c = mix(c, vec3(0.165, 0.415, 0.604), smoothstep(2.0, 6.0, vD));
          float w = sin(vW.x * 0.5 + uTime * 1.3) * sin(vW.z * 0.45 - uTime * 1.1);
          c += vec3(0.06) * step(0.9, w);
          float lap = 0.35 + 0.15 * sin(uTime * 1.5 + vW.x * 0.3 + vW.z * 0.2);
          float foam = 1.0 - smoothstep(lap, lap + 0.2, vD);
          c = mix(c, vec3(0.97, 0.99, 1.0), foam);
          vec2 cell = floor(vW.xz * 1.6);
          float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          c += vec3(1.0, 0.96, 0.85) * step(0.985, r) * step(0.7, sin(uTime * 3.0 + r * 50.0)) * uLight;
          gl_FragColor = vec4(c * uLight, mix(0.75, 1.0, smoothstep(0.5, 5.0, vD)));` + THREE.ShaderChunk.fog_fragment + "}",
    });
  }

  /** Change the land under the brush. */
  private applyBrush(dt: number) {
    if (!this.hit) return;
    const { x: cx, z: cz } = this.hit;
    const r = this.brush;
    const i0 = Math.max(0, Math.floor((cx - r + SIZE / 2) / STEP)), i1 = Math.min(N, Math.ceil((cx + r + SIZE / 2) / STEP));
    const j0 = Math.max(0, Math.floor((cz - r + SIZE / 2) / STEP)), j1 = Math.min(N, Math.ceil((cz + r + SIZE / 2) / STEP));
    const h = this.heights, old = this.tool === "smooth" ? h.slice() : h;
    for (let iz = j0; iz <= j1; iz++) for (let ix = i0; ix <= i1; ix++) {
      const x = -SIZE / 2 + ix * STEP, z = -SIZE / 2 + iz * STEP, d = Math.hypot(x - cx, z - cz);
      if (d > r) continue;
      const f = smooth(r, r * 0.3, d), i = this.idx(ix, iz);
      switch (this.tool) {
        case "raise": h[i] = Math.min(40, h[i] + 5 * f * dt); break;
        case "lower": h[i] = Math.max(-7, h[i] - 5 * f * dt); break;
        case "flatten": h[i] += (this.flattenH - h[i]) * Math.min(1, f * dt * 6); break;
        case "smooth": {
          let s = 0, n = 0;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            const jx = ix + dx, jz = iz + dz;
            if (jx < 0 || jz < 0 || jx > N || jz > N) continue;
            s += old[this.idx(jx, jz)];
            n++;
          }
          h[i] += (s / n - h[i]) * Math.min(1, f * dt * 8);
          break;
        }
        case "paint": if (d < r * 0.85) this.paint[i] = this.paintIdx; break;
      }
    }
    // Keep things sitting on the ground.
    for (const p of this.placed) if (Math.hypot(p.x - cx, p.z - cz) < r + 1) p.mesh.position.y = this.groundFor(p.id, p.x, p.z);
    this.markDirty(j0, j1);
    this.saveDirty = true;
  }

  private groundFor(id: string, x: number, z: number) {
    const h = this.heightAt(x, z);
    return ITEMS[id]?.water || (id === "dock" && h < 0) ? Math.max(0, h) : h;
  }

  // --- Placing things -------------------------------------------------------------------------

  private canPlace(id: string, x: number, z: number) {
    if (Math.abs(x) > SIZE / 2 - 1 || Math.abs(z) > SIZE / 2 - 1) return false;
    const h = this.heightAt(x, z), def = ITEMS[id];
    if (def.water) return h < -0.3;
    if (id === "dock") return true;
    return h > 0.05;
  }

  private addThing(id: string, x: number, z: number, rot: number, fx = true): Placed | undefined {
    const def = ITEMS[id];
    if (!def) return;
    const mesh = bake(def.build());
    mesh.position.set(x, this.groundFor(id, x, z), z);
    mesh.rotation.y = rot;
    this.scene.add(mesh);
    const p: Placed = { id, x, z, rot, mesh };
    if (def.wander) {
      p.home = { x, z };
      p.target = { x, z };
      p.wait = Math.random() * 3;
      p.walk = 0;
    }
    if (def.light) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xffd890, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
      const top = new THREE.Box3().setFromObject(mesh).max.y - mesh.position.y;
      halo.position.set(0, Math.min(top, id === "lighthouse" ? 8 : top * 0.7), 0);
      halo.scale.setScalar(id === "lighthouse" ? 9 : id === "lamp" || id === "campfire" ? 4 : 6);
      mesh.add(halo);
      p.halo = halo;
    }
    mesh.userData.placed = p;
    this.placed.push(p);
    if (fx) {
      mesh.scale.setScalar(0.01);
      this.pop(mesh);
      this.beep(500 + Math.random() * 200, 900, 0.12);
      this.saveDirty = true;
      this.history.push(p);
    }
    return p;
  }

  private pops: Array<{ obj: THREE.Object3D; t: number }> = [];
  private pop(obj: THREE.Object3D) {
    this.pops.push({ obj, t: 0 });
  }

  private removeThing(p: Placed) {
    this.scene.remove(p.mesh);
    this.placed.splice(this.placed.indexOf(p), 1);
    this.beep(400, 150, 0.15);
    this.saveDirty = true;
  }

  private undo() {
    while (this.history.length) {
      const p = this.history.pop()!;
      if (!this.placed.includes(p)) continue;
      this.removeThing(p);
      this.toast(`↩️ Took back the ${ITEMS[p.id].name}`);
      return;
    }
    this.toast("Nothing to undo!");
  }

  private setGhost(id: string) {
    this.ghostId = id;
    if (this.ghost) this.scene.remove(this.ghost);
    this.ghost = ITEMS[id].build();
    this.ghost.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    this.scene.add(this.ghost);
    this.ghost.visible = this.mode === "build";
  }

  // --- Walking around ---------------------------------------------------------------------------

  private rebuildAvatar() {
    const pos = this.avatar.root.position.clone();
    this.scene.remove(this.avatar.root);
    this.avatar = buildAvatar(this.look);
    this.avatar.root.position.copy(pos);
    this.scene.add(this.avatar.root);
  }

  private rebuildPets() {
    for (const p of this.pets) this.scene.remove(p.mesh);
    this.pets = this.petIds.filter((id) => PETS[id]).map((id, i) => {
      const mesh = bake(PETS[id].build());
      // Legs and tails stay separate so they can wiggle.
      mesh.userData.legs = mesh.children.filter((c) => c.name === "leg" || c.name === "tail");
      mesh.scale.setScalar(0.85);
      this.scene.add(mesh);
      return { id, mesh, x: this.me.x - 1.5 - i, z: this.me.z + 1.5, facing: 0, walk: 0 };
    });
  }

  private updateWalk(dt: number) {
    const k = this.keys;
    let ix = 0, iz = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) iz -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) iz += 1;
    if (k.has("KeyA") || k.has("ArrowLeft")) ix -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) ix += 1;
    const l = Math.hypot(ix, iz);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let mx = 0, mz = 0;
    if (l > 0) {
      mx = (ix * c + iz * s) / l;
      mz = (-ix * s + iz * c) / l;
    }
    const speed = k.has("ShiftLeft") || k.has("ShiftRight") ? 13 : 6.5;
    this.meVel.x += (mx * speed - this.meVel.x) * Math.min(1, dt * 10);
    this.meVel.z += (mz * speed - this.meVel.z) * Math.min(1, dt * 10);
    const g = this.heightAt(this.me.x, this.me.z);
    const onGround = this.me.y <= Math.max(g, -0.6) + 0.02;
    if (k.has("Space") && onGround) this.meVel.y = 7;
    this.meVel.y -= 22 * dt;
    let nx = this.me.x + this.meVel.x * dt, nz = this.me.z + this.meVel.z * dt;
    // Bump into big things like houses and trees.
    for (const p of this.placed) {
      const r = ITEMS[p.id].r;
      if (!r) continue;
      const dx = nx - p.x, dz = nz - p.z, d = Math.hypot(dx, dz), min = r + 0.35;
      if (d < min && d > 0.001) {
        nx = p.x + (dx / d) * min;
        nz = p.z + (dz / d) * min;
      }
    }
    // Wade into shallow water, but not out to sea.
    if (this.heightAt(nx, nz) < -1.2) {
      nx = this.me.x;
      nz = this.me.z;
    }
    this.me.x = clamp(nx, -SIZE / 2 + 1, SIZE / 2 - 1);
    this.me.z = clamp(nz, -SIZE / 2 + 1, SIZE / 2 - 1);
    this.me.y += this.meVel.y * dt;
    const floor = Math.max(this.heightAt(this.me.x, this.me.z), -0.6);
    if (this.me.y < floor) {
      this.me.y = floor;
      this.meVel.y = 0;
    }
    if (l > 0) this.facing += angleDiff(Math.atan2(mx, mz), this.facing) * Math.min(1, dt * 12);
    const moving = Math.hypot(this.meVel.x, this.meVel.z) > 0.5;
    this.animateAvatar(dt, moving);
  }

  private animateAvatar(dt: number, moving: boolean) {
    const a = this.avatar;
    a.root.position.copy(this.me);
    a.root.rotation.y = this.facing;
    if (moving) this.walkT += dt * 10;
    const sw = moving ? Math.sin(this.walkT) * 0.7 : 0;
    a.legL.rotation.x = sw;
    a.legR.rotation.x = -sw;
    a.armL.rotation.x = -sw * 0.8;
    a.armR.rotation.x = sw * 0.8;
    a.body.position.y = moving ? Math.abs(Math.cos(this.walkT)) * 0.06 : Math.sin(this.now * 2) * 0.01;
  }

  private updatePets(dt: number) {
    this.pets.forEach((p, i) => {
      // Each friend trots along behind you, in a little line.
      const side = i - (this.pets.length - 1) / 2;
      const bx = this.me.x - Math.sin(this.facing) * (1.6 + i * 0.4) + Math.cos(this.facing) * side * 1.2;
      const bz = this.me.z - Math.cos(this.facing) * (1.6 + i * 0.4) - Math.sin(this.facing) * side * 1.2;
      const dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz);
      const moving = d > 0.4;
      if (moving) {
        const sp = Math.min(d * 3, 10);
        p.x += (dx / d) * sp * dt;
        p.z += (dz / d) * sp * dt;
        p.facing += angleDiff(Math.atan2(dx, dz), p.facing) * Math.min(1, dt * 8);
        p.walk += dt * 14;
      } else p.facing += angleDiff(Math.atan2(this.me.x - p.x, this.me.z - p.z), p.facing) * Math.min(1, dt * 4);
      const y = Math.max(this.heightAt(p.x, p.z), p.id === "duck" ? 0 : -0.6);
      p.mesh.position.set(p.x, y + (moving ? Math.abs(Math.sin(p.walk)) * 0.12 : 0), p.z);
      p.mesh.rotation.y = p.facing;
      (p.mesh.userData.legs as THREE.Object3D[]).forEach((l, k) => (l.rotation.x = moving ? Math.sin(p.walk + k * Math.PI) * 0.6 : l.name === "tail" ? -0.9 + Math.sin(this.now * 8) * 0.3 : 0));
    });
  }

  // --- Things that move by themselves -----------------------------------------------------------------

  private updateLife(dt: number, night: number) {
    for (const p of this.placed) {
      const def = ITEMS[p.id];
      for (const c of p.mesh.children) {
        if (c.name !== "anim") continue;
        if (c.userData.spin) c.rotation[p.id === "windmill" ? "z" : "y"] += c.userData.spin * dt;
        if (c.userData.flicker) c.scale.set(1 + Math.sin(this.now * 17) * 0.08, 1 + Math.sin(this.now * 13) * 0.15, 1 + Math.sin(this.now * 19) * 0.08);
        if (c.userData.bob) c.position.y = Math.sin(this.now * (p.id === "balloon" ? 0.8 : 4)) * (p.id === "balloon" ? 0.6 : 0.08);
        c.traverse((o) => o.userData.nightOnly && (o.visible = night > 0.4));
      }
      if (p.halo) (p.halo.material as THREE.SpriteMaterial).opacity = night * 0.85;
      if (!def.wander || !p.home || !p.target) continue;
      // Wander about near home.
      p.wait! -= dt;
      const dx = p.target.x - p.x, dz = p.target.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.2) {
        if (p.wait! <= 0) {
          const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 6;
          const tx = p.home.x + Math.cos(a) * r, tz = p.home.z + Math.sin(a) * r;
          const th = this.heightAt(tx, tz);
          if (def.wander === "water" ? th < -0.3 : th > 0.1) p.target = { x: tx, z: tz };
          p.wait = 2 + Math.random() * 4;
        }
      } else {
        const sp = p.id === "bunny" ? 2.4 : p.id === "cow" ? 0.9 : 1.4;
        p.x += (dx / d) * sp * dt;
        p.z += (dz / d) * sp * dt;
        p.walk! += dt * 10;
        p.mesh.rotation.y += angleDiff(Math.atan2(dx, dz), p.mesh.rotation.y) * Math.min(1, dt * 6);
      }
      for (const c of p.mesh.children) if (c.name === "leg") c.rotation.x = d >= 0.2 ? Math.sin(p.walk! + c.position.x * 9 + c.position.z * 5) * 0.5 : 0;
      const hop = d >= 0.2 ? Math.abs(Math.sin(p.walk!)) * (p.id === "bunny" ? 0.25 : 0.06) : 0;
      p.mesh.position.set(p.x, this.groundFor(p.id, p.x, p.z) + hop + (def.wander === "water" ? Math.sin(this.now * 2 + p.x) * 0.04 : 0), p.z);
    }
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const pp = this.pops[i];
      pp.t += dt * 4;
      const t = Math.min(1, pp.t);
      if (t < 1) pp.obj.scale.setScalar(Math.max(0.01, t * (1.2 - 0.2 * t) + Math.sin(t * Math.PI) * 0.15));
      else {
        pp.obj.scale.setScalar(1);
        this.pops.splice(i, 1);
      }
    }
  }

  // --- Main loop --------------------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    this.now += dt;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    // Day and night.
    if (this.timeMode === "auto") this.time = (this.time + dt / 360) % 1;
    else this.time += ((this.timeMode === "day" ? 0.35 : 0.85) - this.time) * Math.min(1, dt * 2);
    const sunA = (this.time - 0.25) * Math.PI * 2;
    const sunH = Math.cos(sunA);
    const night = clamp(1 - (sunH + 0.15) / 0.4, 0, 1);
    const sunset = clamp(1 - Math.abs(sunH - 0.1) / 0.3, 0, 1) * (1 - night);
    this.skyU.top.value.set(0x4a90d8).lerp(new THREE.Color(0x0a1438), night);
    this.skyU.hor.value.set(0xd8f0f8).lerp(new THREE.Color(0xffb88a), sunset * 0.7).lerp(new THREE.Color(0x2a3458), night);
    (this.scene.fog as THREE.Fog).color.copy(this.skyU.hor.value);
    (this.stars.material as THREE.PointsMaterial).opacity = night;
    this.sun.intensity = 1.7 * (1 - night) + 0.2;
    this.sun.color.set(0xfff2d8).lerp(new THREE.Color(0xffa870), sunset * 0.6).lerp(new THREE.Color(0x9fb4ff), night);
    this.hemi.intensity = 1.0 - night * 0.6;
    const center = this.mode === "walk" ? this.me : this.target;
    this.sun.position.set(center.x + Math.sin(sunA) * 60, Math.max(20, sunH * 90), center.z - 40);
    this.sun.target.position.copy(center);
    this.waterU.uTime.value = this.now;
    this.waterU.uLight.value = 1 - night * 0.55;

    this.updateCamera(dt);
    this.updatePointer();
    if (this.mouseDown && this.mode === "terrain") this.applyBrush(dt);
    if (this.terrainDirty) this.updateTerrain();
    if (this.mode === "walk") {
      this.updateWalk(dt);
      this.updatePets(dt);
    } else this.animateAvatar(dt, false);
    this.updateLife(dt, night);
    for (const p of this.placed) if (p !== this.hover) p.mesh.scale.x === 1.1 && p.mesh.scale.setScalar(1);
    if (this.hover) this.hover.mesh.scale.setScalar(1.1);
  }

  private updateCamera(dt: number) {
    const k = this.keys;
    this.dist += (this.distGoal - this.dist) * Math.min(1, dt * 7);
    if (this.mode === "enjoy") this.yaw += dt * 0.07;
    if (k.has("KeyQ")) this.yaw += dt * 1.8;
    if (k.has("KeyE")) this.yaw -= dt * 1.8;
    if (this.mode === "walk") {
      const t = new THREE.Vector3(this.me.x, this.me.y + 1.3, this.me.z);
      const d = clamp(this.dist, 5, 30);
      this.camera.position.set(t.x + Math.sin(this.yaw) * Math.cos(this.pitch) * d, t.y + Math.sin(this.pitch) * d, t.z + Math.cos(this.yaw) * Math.cos(this.pitch) * d);
      const minY = this.heightAt(this.camera.position.x, this.camera.position.z) + 0.8;
      if (this.camera.position.y < minY) this.camera.position.y = minY;
      this.camera.lookAt(t);
    } else {
      let ix = 0, iz = 0;
      if (k.has("KeyW") || k.has("ArrowUp")) iz -= 1;
      if (k.has("KeyS") || k.has("ArrowDown")) iz += 1;
      if (k.has("KeyA") || k.has("ArrowLeft")) ix -= 1;
      if (k.has("KeyD") || k.has("ArrowRight")) ix += 1;
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), sp = this.dist * 0.8 * dt;
      this.target.x = clamp(this.target.x + (ix * c + iz * s) * sp, -SIZE / 2, SIZE / 2);
      this.target.z = clamp(this.target.z + (-ix * s + iz * c) * sp, -SIZE / 2, SIZE / 2);
      this.target.y += (Math.max(0, this.heightAt(this.target.x, this.target.z)) - this.target.y) * Math.min(1, dt * 4);
      const t = this.target;
      this.camera.position.set(t.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist, t.y + Math.sin(this.pitch) * this.dist, t.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist);
      this.camera.lookAt(t);
    }
    this.scene.getObjectByName("sky")!.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);
  }

  private updatePointer() {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    this.hit = this.rayGround();
    // Pointing at the sea outside the island: use the water level.
    if (!this.hit) {
      const r = this.raycaster.ray;
      if (r.direction.y < -0.01) {
        const t = -r.origin.y / r.direction.y;
        const p = r.origin.clone().addScaledVector(r.direction, t);
        if (Math.abs(p.x) < SIZE / 2 && Math.abs(p.z) < SIZE / 2) this.hit = p;
      }
    }
    const ui = this.mode !== "walk" && this.mode !== "enjoy" && !this.overUi;
    this.ring.visible = !!this.hit && ui && this.mode !== "remove";
    if (this.ghost) this.ghost.visible = !!this.hit && ui && this.mode === "build";
    this.hover = undefined;
    if (!this.hit || !ui) return;
    const hx = this.hit.x, hz = this.hit.z;
    if (this.mode === "build") {
      const id = this.ghostId, y = this.groundFor(id, hx, hz);
      this.ghost!.position.set(hx, y, hz);
      this.ghost!.rotation.y = this.ghostRot;
      const ok = this.canPlace(id, hx, hz);
      const r = Math.max(0.8, ITEMS[id].r + 0.3);
      this.ring.position.set(hx, y + 0.08, hz);
      this.ring.scale.setScalar(r);
      (this.ring.material as THREE.MeshBasicMaterial).color.set(ok ? 0x6aff8a : 0xff5a5a);
    } else if (this.mode === "terrain") {
      this.ring.position.set(hx, Math.max(this.hit.y, 0) + 0.15, hz);
      this.ring.scale.setScalar(this.brush);
      (this.ring.material as THREE.MeshBasicMaterial).color.set(this.tool === "paint" ? PAINTS[this.paintIdx].color : 0xffffff);
    } else if (this.mode === "remove") {
      const objHits = this.raycaster.intersectObjects(this.placed.map((p) => p.mesh), true);
      let o: THREE.Object3D | null = objHits[0]?.object ?? null;
      while (o && !o.userData.placed) o = o.parent;
      this.hover = o?.userData.placed as Placed | undefined;
      if (!this.hover) {
        // Or the nearest small thing under the mouse.
        let best = 1.5;
        for (const p of this.placed) {
          const d = Math.hypot(p.x - hx, p.z - hz);
          if (d < best) {
            best = d;
            this.hover = p;
          }
        }
      }
    }
  }

  /** Walk along the mouse ray until it goes under the ground. */
  private rayGround(): THREE.Vector3 | undefined {
    const { origin: o, direction: d } = this.raycaster.ray;
    let t = 0, prev = 0;
    for (let n = 0; n < 5000; n++) {
      const y = o.y + d.y * t;
      if (y > 46) {
        if (d.y >= 0) return;
        prev = t;
        t += (y - 46) / -d.y + 0.01;
        continue;
      }
      if (y < -9) return;
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (Math.abs(x) < SIZE / 2 && Math.abs(z) < SIZE / 2 && y <= this.heightAt(x, z)) {
        let a = prev, b = t;
        for (let k = 0; k < 12; k++) {
          const m = (a + b) / 2;
          if (o.y + d.y * m <= this.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m;
          else a = m;
        }
        return o.clone().addScaledVector(d, b);
      }
      prev = t;
      t += 0.6 + t * 0.002;
    }
    return;
  }

  // --- Input ------------------------------------------------------------------------------------

  private overUi = false;

  private bindInput() {
    const cv = this.renderer.domElement;
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("mousemove", (e) => {
      this.mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      if (this.rightDown) {
        this.yaw -= (e.clientX - this.lastMX) * 0.006;
        this.pitch = clamp(this.pitch + (e.clientY - this.lastMY) * 0.004, this.mode === "walk" ? 0.05 : 0.2, 1.45);
      }
      this.lastMX = e.clientX;
      this.lastMY = e.clientY;
      this.overUi = false;
    });
    cv.addEventListener("mousedown", (e) => {
      this.lastMX = e.clientX;
      this.lastMY = e.clientY;
      if (e.button === 2) {
        this.rightDown = true;
        return;
      }
      if (e.button !== 0) return;
      this.mouseDown = true;
      this.updatePointer();
      if (this.mode === "build" && this.hit) {
        if (this.canPlace(this.ghostId, this.hit.x, this.hit.z)) this.addThing(this.ghostId, this.hit.x, this.hit.z, this.ghostRot);
        else this.toast(ITEMS[this.ghostId].water ? "🌊 That goes on the water!" : "🌊 That needs dry land!");
      }
      if (this.mode === "terrain" && this.hit) this.flattenH = Math.max(this.hit.y, 0.3);
      if (this.mode === "remove" && this.hover) this.removeThing(this.hover);
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 2) this.rightDown = false;
      if (e.button === 0) this.mouseDown = false;
    });
    cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (this.mode === "terrain" && e.shiftKey) this.setBrush(this.brush - Math.sign(e.deltaY));
      // Gentle zoom: a little bit per wheel click, and it glides there smoothly.
      else this.distGoal = clamp(this.distGoal * Math.exp(clamp(e.deltaY, -100, 100) * 0.0004), this.mode === "walk" ? 4 : 6, this.mode === "walk" ? 30 : 330);
    }, { passive: false });
    window.addEventListener("keydown", (e) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.code === "KeyR") this.ghostRot += Math.PI / 4;
      if (e.code === "Digit1") this.setMode("build");
      if (e.code === "Digit2") this.setMode("terrain");
      if (e.code === "Digit3") this.setMode("remove");
      if (e.code === "Digit4") this.setMode(this.mode === "walk" ? "build" : "walk");
      if (e.code === "Digit5") this.setMode(this.mode === "enjoy" ? "build" : "enjoy");
      if (e.code === "KeyZ" && (e.ctrlKey || e.metaKey)) this.undo();
      if (e.code === "BracketLeft") this.setBrush(this.brush - 1);
      if (e.code === "BracketRight") this.setBrush(this.brush + 1);
      if (e.code === "Escape") {
        if (this.ui.me.style.display !== "none") this.ui.me.style.display = "none";
        else if (this.mode === "walk" || this.mode === "enjoy") this.setMode("build");
      }
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
  }

  private setBrush(n: number) {
    this.brush = clamp(n, 1.5, 30);
    const s = this.ui.panel.querySelector("#brush") as HTMLInputElement | null;
    if (s) s.value = String(this.brush);
  }

  // --- Saving -----------------------------------------------------------------------------------

  private save() {
    const i16 = new Int16Array(this.heights.length);
    for (let i = 0; i < i16.length; i++) i16[i] = Math.round(this.heights[i] * 50);
    const data: SaveData = {
      v: 2,
      h: toB64(new Uint8Array(i16.buffer)),
      p: toB64(this.paint),
      o: this.placed.map((p) => [p.id, +p.x.toFixed(2), +p.z.toFixed(2), +p.rot.toFixed(3)]),
      look: this.look,
      pets: this.petIds,
      me: [+this.me.x.toFixed(2), +this.me.z.toFixed(2)],
      time: this.timeMode,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      this.saveDirty = false;
      if (this.ui.saved) {
        this.ui.saved.textContent = "💾 Saved";
        setTimeout(() => this.ui.saved && (this.ui.saved.textContent = "💾 Saves by itself"), 1500);
      }
    } catch {
      this.toast("⚠️ Couldn't save. Your island might be too big!");
    }
  }

  private load(): boolean {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "") as SaveData;
      if (!d || (d.v !== 1 && d.v !== 2)) return false;
      if (d.v === 2) {
        const i16 = new Int16Array(fromB64(d.h).buffer, 0, this.heights.length);
        for (let i = 0; i < i16.length; i++) this.heights[i] = i16[i] / 50;
        this.paint.set(fromB64(d.p).subarray(0, this.paint.length));
        for (const [id, x, z, rot] of d.o) this.addThing(id, x, z, rot, false);
      } else this.growOldIsland(d);
      if (d.look) this.look = { ...DEFAULT_LOOK, ...d.look };
      if (d.pets) this.petIds = d.pets;
      if (d.me) this.me.set(d.me[0], 0, d.me[1]);
      if (d.time) this.timeMode = d.time;
      this.me.y = Math.max(this.heightAt(this.me.x, this.me.z), -0.6);
      return true;
    } catch {
      return false;
    }
  }

  /** An island from before the big update: keep everything you built and changed, and grow the big island around it. */
  private growOldIsland(d: SaveData) {
    const OLD = 128, W = OLD + 1;
    const oh = new Float32Array(fromB64(d.h).buffer, 0, W * W), op = fromB64(d.p);
    const edited = new Uint8Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, b = oldIslandHeight(i - 64, j - 64);
      if (Math.abs(oh[k] - b) > 0.03) edited[k] |= 1;
      if (op[k] !== (b < 1.1 ? 3 : 0)) edited[k] |= 2;
    }
    this.generate();
    for (let iz = 0; iz <= N; iz++) for (let ix = 0; ix <= N; ix++) {
      const gx = -SIZE / 2 + ix * STEP + 64, gz = -SIZE / 2 + iz * STEP + 64;
      if (gx < 0 || gz < 0 || gx > OLD || gz > OLD) continue;
      const i0 = Math.min(OLD - 1, Math.floor(gx)), j0 = Math.min(OLD - 1, Math.floor(gz)), fx = gx - i0, fz = gz - j0;
      const k00 = j0 * W + i0, k10 = k00 + 1, k01 = k00 + W, k11 = k01 + 1;
      if ((edited[k00] | edited[k10] | edited[k01] | edited[k11]) & 1)
        this.heights[this.idx(ix, iz)] = (oh[k00] * (1 - fx) + oh[k10] * fx) * (1 - fz) + (oh[k01] * (1 - fx) + oh[k11] * fx) * fz;
      const kn = Math.round(gz) * W + Math.round(gx);
      if (edited[kn] & 2) this.paint[this.idx(ix, iz)] = op[kn];
    }
    for (const [id, x, z, rot] of d.o) this.addThing(id, x, z, rot, false);
    this.scatter((x, z) => Math.abs(x) < 72 && Math.abs(z) < 72);
    this.saveDirty = true;
    setTimeout(() => this.toast("🏝️ Your island grew SO much bigger! Everything you built is still here."), 800);
  }

  // --- Sound ------------------------------------------------------------------------------------

  private audio?: AudioContext;
  private beep(f0: number, f1: number, dur: number) {
    try {
      this.audio ??= new AudioContext();
      const a = this.audio, t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      /* no sound */
    }
  }

  // --- Screen buttons and menus -----------------------------------------------------------------

  private el(tag: string, css: Partial<CSSStyleDeclaration>, html = "", parent: HTMLElement = document.body) {
    const d = document.createElement(tag);
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", userSelect: "none" }, css);
    d.innerHTML = html;
    parent.appendChild(d);
    d.addEventListener("mouseenter", () => (this.overUi = true));
    d.addEventListener("mousedown", (e) => e.stopPropagation());
    return d;
  }

  private button(parent: HTMLElement, html: string, on: () => void, active = false, color = "#3a9a6a") {
    const b = this.el("div", {
      padding: "8px 12px", borderRadius: "12px", cursor: "pointer", fontWeight: "900", fontSize: "15px", textAlign: "center",
      background: active ? "#ffb020" : color, border: `3px solid ${active ? "#fff" : "rgba(255,255,255,0.4)"}`, textShadow: "0 1px 2px rgba(0,0,0,0.4)",
    }, html, parent);
    b.addEventListener("click", on);
    return b;
  }

  private buildUi() {
    this.ui.top = this.el("div", { position: "fixed", top: "10px", left: "10px", right: "10px", display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", pointerEvents: "auto" });
    this.ui.panel = this.el("div", { position: "fixed", left: "10px", right: "10px", bottom: "10px", padding: "10px", borderRadius: "16px", background: "rgba(20,40,60,0.72)", display: "flex", flexDirection: "column", gap: "8px", maxHeight: "34vh", overflowY: "auto" });
    this.ui.toast = this.el("div", { position: "fixed", left: "50%", top: "70px", transform: "translateX(-50%)", padding: "8px 16px", borderRadius: "12px", background: "rgba(20,30,50,0.7)", fontWeight: "700", fontSize: "18px", opacity: "0", transition: "opacity 0.3s", pointerEvents: "none" });
    this.ui.me = this.el("div", { position: "fixed", inset: "0", margin: "auto", width: "min(640px, 92vw)", height: "fit-content", maxHeight: "88vh", overflowY: "auto", padding: "18px", borderRadius: "20px", background: "rgba(30,50,80,0.92)", display: "none", flexDirection: "column", gap: "10px", zIndex: "5" });
    this.ui.enjoy = this.el("div", { position: "fixed", left: "12px", bottom: "12px", display: "none", gap: "8px" });
    this.button(this.ui.enjoy, "🏗️ Back to building", () => this.setMode("build"), false, "#3a9a6a");
    this.button(this.ui.enjoy, "👣 Go for a walk", () => this.setMode("walk"), false, "#4a7ae8");
    this.renderTop();
  }

  private renderTop() {
    const t = this.ui.top;
    t.innerHTML = "";
    this.el("div", { fontWeight: "900", fontSize: "22px", textShadow: "0 2px 4px rgba(0,0,0,0.5)", marginRight: "6px" }, "🏝️ Dreamy Isle", t);
    const modes: Array<[Mode, string]> = [["build", "🏗️ Build"], ["terrain", "⛰️ Shape Land"], ["remove", "🗑️ Delete"], ["walk", "👣 Walk"], ["enjoy", "😌 Enjoy"]];
    modes.forEach(([m, label], i) => this.button(t, `${label} <small>(${i + 1})</small>`, () => this.setMode(m), this.mode === m));
    this.button(t, "↩️ Undo", () => this.undo(), false, "#8a6a3a");
    this.button(t, "🧑 Me & Friends", () => this.openMe(), false, "#c86ae8");
    const tm = { auto: "🔄 Day/Night", day: "☀️ Always Day", night: "🌙 Always Night" }[this.timeMode];
    this.button(t, tm, () => {
      this.timeMode = this.timeMode === "auto" ? "day" : this.timeMode === "day" ? "night" : "auto";
      this.saveDirty = true;
      this.renderTop();
    }, false, "#4a7ae8");
    this.button(t, "🆕 New Island", () => {
      if (confirm("Start a brand new island? Your current island will be gone!")) {
        this.newIsland();
        this.save();
      }
    }, false, "#c8583a");
    this.ui.saved = this.el("div", { fontSize: "14px", opacity: "0.9", textShadow: "0 1px 3px rgba(0,0,0,0.6)" }, "💾 Saves by itself", t);
  }

  private setMode(m: Mode) {
    this.mode = m;
    if (m === "build" && !this.ghost) this.setGhost(this.ghostId);
    if (this.ghost) this.ghost.visible = m === "build";
    this.ui.top.style.display = m === "enjoy" ? "none" : "flex";
    this.ui.enjoy.style.display = m === "enjoy" ? "flex" : "none";
    if (m === "enjoy") {
      this.pitch = 0.42;
      this.distGoal = Math.max(this.distGoal, 60);
      this.toast("😌 Sit back and enjoy your island! Drag or scroll to look around · Esc to build again");
    } else if (m === "walk") {
      this.dist = this.distGoal = 12;
      this.pitch = 0.35;
      this.yaw = this.facing + Math.PI;
      this.me.y = Math.max(this.heightAt(this.me.x, this.me.z), -0.6);
      this.rebuildPets();
      this.toast("👣 WASD to walk · SPACE jump · SHIFT run · right-drag or Q/E to look · Esc to build again");
    } else {
      for (const p of this.pets) p.mesh.visible = false;
      if (this.dist < 25) {
        this.dist = this.distGoal = 70;
        this.pitch = 0.75;
        this.target.set(this.me.x, 0, this.me.z);
      }
    }
    for (const p of this.pets) p.mesh.visible = m === "walk";
    this.renderTop();
    this.renderPanel();
  }

  private renderPanel() {
    const p = this.ui.panel;
    p.innerHTML = "";
    p.style.display = this.mode === "walk" || this.mode === "enjoy" ? "none" : "flex";
    const row = () => this.el("div", { display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }, "", p);
    if (this.mode === "build") {
      const tabs = row();
      for (const c of CATEGORIES) this.button(tabs, `${c.emoji} ${c.name}`, () => {
        this.cat = c.id;
        this.renderPanel();
      }, this.cat === c.id, "#2a6a8a");
      const items = row();
      for (const [id, def] of Object.entries(ITEMS)) {
        if (def.cat !== this.cat) continue;
        const b = this.button(items, `<div style="font-size:26px">${def.emoji}</div><div style="font-size:12px">${def.name}</div>`, () => {
          this.setGhost(id);
          this.renderPanel();
        }, this.ghostId === id, "#3a7a5a");
        b.style.width = "86px";
      }
      this.el("div", { fontSize: "13px", opacity: "0.85" }, "Click to place · <b>R</b> rotate · <b>WASD</b> move camera · <b>right-drag</b> or <b>Q/E</b> turn · <b>wheel</b> zoom", p);
    } else if (this.mode === "terrain") {
      const tools = row();
      const list: Array<[Tool, string]> = [["raise", "⬆️ Raise"], ["lower", "⬇️ Dig (make water!)"], ["flatten", "➖ Flatten"], ["smooth", "〰️ Smooth"], ["paint", "🎨 Paint"]];
      for (const [t, label] of list) this.button(tools, label, () => {
        this.tool = t;
        this.renderPanel();
      }, this.tool === t, "#6a5a3a");
      const sz = this.el("label", { fontWeight: "900", fontSize: "15px", display: "flex", alignItems: "center", gap: "6px" }, `Brush size <input id="brush" type="range" min="1.5" max="30" step="0.5" value="${this.brush}">`, tools);
      sz.querySelector("input")!.addEventListener("input", (e) => (this.brush = Number((e.target as HTMLInputElement).value)));
      if (this.tool === "paint") {
        const pr = row();
        PAINTS.forEach((pt, i) => {
          const b = this.button(pr, `${pt.emoji} ${pt.name}`, () => {
            this.paintIdx = i;
            this.renderPanel();
          }, this.paintIdx === i, `#${pt.color.toString(16).padStart(6, "0")}`);
          b.style.color = "#2a2f3a";
          b.style.textShadow = "none";
        });
      }
      this.el("div", { fontSize: "13px", opacity: "0.85" }, "Hold the mouse button and drag over the land · dig below the sea to make ponds and rivers · <b>[ ]</b> or <b>Shift+wheel</b> brush size", p);
    } else if (this.mode === "remove") {
      this.el("div", { fontSize: "16px", fontWeight: "700" }, "🗑️ Click on something to delete it. It wiggles when you point at it. Oops? Press ↩️ Undo (or Ctrl+Z) to undo the last thing you built.", p);
    }
  }

  private openMe() {
    const m = this.ui.me;
    m.style.display = "flex";
    m.innerHTML = "";
    this.el("div", { fontSize: "28px", fontWeight: "900", textAlign: "center" }, "🧑 Make Your Avatar", m);
    const pick = (label: string, opts: Array<{ html: string; color?: number }>, cur: number, set: (i: number) => void) => {
      this.el("div", { fontWeight: "900", fontSize: "16px" }, label, m);
      const r = this.el("div", { display: "flex", gap: "6px", flexWrap: "wrap" }, "", m);
      opts.forEach((o, i) => {
        const b = this.button(r, o.html, () => {
          set(i);
          this.rebuildAvatar();
          this.saveDirty = true;
          this.openMe();
        }, i === cur, o.color !== undefined ? `#${o.color.toString(16).padStart(6, "0")}` : "#3a6a8a");
        if (o.color !== undefined) {
          b.style.width = "34px";
          b.style.height = "22px";
        }
      });
    };
    const L = this.look;
    pick("Skin", SKIN_TONES.map((c) => ({ html: "", color: c })), L.skin, (i) => (L.skin = i));
    pick("Hair color", HAIR_COLORS.map((c) => ({ html: "", color: c })), L.hair, (i) => (L.hair = i));
    pick("Hair style", HAIR_STYLES.map((s) => ({ html: s })), L.style, (i) => (L.style = i));
    pick("Shirt", SHIRT_COLORS.map((c) => ({ html: "", color: c })), L.shirt, (i) => (L.shirt = i));
    pick("Pants", PANTS_COLORS.map((c) => ({ html: "", color: c })), L.pants, (i) => (L.pants = i));
    pick("Hat", HATS.map((s) => ({ html: s })), L.hat, (i) => (L.hat = i));
    this.el("div", { fontSize: "24px", fontWeight: "900", textAlign: "center", marginTop: "8px" }, `🐾 Animal Friends <span style="font-size:15px">(pick up to 3 to follow you)</span>`, m);
    const pr = this.el("div", { display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "center" }, "", m);
    for (const [id, pet] of Object.entries(PETS)) {
      const on = this.petIds.includes(id);
      const b = this.button(pr, `<div style="font-size:30px">${pet.emoji}</div><div style="font-size:12px">${pet.name}${on ? " ✅" : ""}</div>`, () => {
        if (on) this.petIds = this.petIds.filter((x) => x !== id);
        else if (this.petIds.length < 3) this.petIds.push(id);
        else this.toast("You can have 3 animal friends at a time!");
        this.rebuildPets();
        for (const p of this.pets) p.mesh.visible = this.mode === "walk";
        this.saveDirty = true;
        this.openMe();
      }, on, "#5a8a4a");
      b.style.width = "84px";
    }
    this.button(m, "✅ Done", () => (m.style.display = "none"), false, "#ff8a4a").style.fontSize = "20px";
    this.el("div", { fontSize: "13px", opacity: "0.8", textAlign: "center" }, "Press 👣 Walk to explore your island with your friends!", m);
  }

  private toastT?: number;
  private toast(msg: string) {
    this.ui.toast.textContent = msg;
    this.ui.toast.style.opacity = "1";
    clearTimeout(this.toastT);
    this.toastT = window.setTimeout(() => (this.ui.toast.style.opacity = "0"), 3500);
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}

// --- Making the big island -------------------------------------------------------------------

function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (hash2(ix, iz) * (1 - u) + hash2(ix + 1, iz) * u) * (1 - v) + (hash2(ix, iz + 1) * (1 - u) + hash2(ix + 1, iz + 1) * u) * v;
}
function fbm(x: number, z: number) {
  return vnoise(x, z) * 0.55 + vnoise(x * 2.03 + 17, z * 2.03 + 9) * 0.3 + vnoise(x * 4.1 + 3, z * 4.1 + 31) * 0.15;
}

/** Wide flat grassy plains in the south-west. */
const PLAINS = { x: -70, z: 75, r: 62 };
/** Flat-topped plateaus with steep cliff sides: [x, z, radius, height]. */
const PLATEAUS: Array<[number, number, number, number]> = [[60, 95, 22, 9], [115, 20, 17, 13], [-10, -95, 15, 7], [-125, 55, 13, 11]];
const plainsAmount = (x: number, z: number) => smooth(PLAINS.r + 25, PLAINS.r - 10, Math.hypot(x - PLAINS.x, z - PLAINS.z));

function islandHeight(x: number, z: number) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  const edge = 150 + Math.sin(a * 3 + 0.7) * 14 + Math.sin(a * 5 + 2) * 9 + Math.sin(a * 11) * 4 + (fbm(Math.cos(a) * 3 + 50, Math.sin(a) * 3 + 50) - 0.5) * 30;
  // The middle is the same as the old small island, so old islands fit right in.
  let h = 3.1 - 9 * smooth(edge - 14, edge + 12, r);
  h += 5 * Math.exp(-((x + 14) ** 2 + (z + 12) ** 2) / 160);
  h -= 3.6 * Math.exp(-((x - 14) ** 2 + (z + 4) ** 2) / 40);
  h += Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.35;
  // Rolling hills, but smooth and flat on the plains.
  const wild = smooth(40, 75, r) * (1 - smooth(edge - 35, edge - 8, r)), flat = plainsAmount(x, z);
  h += wild * (fbm(x * 0.018 + 5, z * 0.018) - 0.45) * 9 * (1 - flat * 0.9);
  // A big snowy mountain.
  h += 24 * Math.exp(-((x + 85) ** 2 + (z + 70) ** 2) / 1100) + 11 * Math.exp(-((x + 45) ** 2 + (z + 105) ** 2) / 500) + 8 * Math.exp(-((x + 115) ** 2 + (z + 30) ** 2) / 450);
  // Plateaus: flat tops and cliffs.
  for (const [px, pz, pr, ph] of PLATEAUS) {
    const d = Math.hypot(x - px, z - pz) + (vnoise(x * 0.15 + px, z * 0.15) - 0.5) * 4;
    const top = 3.1 + ph + (vnoise(x * 0.3, z * 0.3) - 0.5) * 0.3;
    h = Math.max(h, h + (top - h) * smooth(pr + 5, pr, d));
  }
  // A lake with a winding river down to the sea.
  h += (-3.5 - h) * smooth(30, 18, Math.hypot(x - 78, z + 45));
  if (z > -45) {
    const rx = 78 + Math.sin(z * 0.035) * 22 + Math.sin(z * 0.09) * 5;
    h += (-1.6 - h) * smooth(6.5, 2.5, Math.abs(x - rx)) * smooth(-45, -25, z);
  }
  // Little islands out in the sea.
  for (const [ix, iz, sz] of [[178, 70, 14], [-165, 120, 18], [30, 182, 12], [-120, -165, 11]]) h = Math.max(h, 3 - (((x - ix) ** 2 + (z - iz) ** 2) / (sz * sz)) * 5);
  return h;
}

function islandPaint(x: number, z: number, h: number) {
  if (h < 1.1) return 3;
  for (const [px, pz, pr, ph] of PLATEAUS) if (Math.hypot(x - px, z - pz) < pr + 1 && h > 3.1 + ph - 0.6) return 1;
  if (h > 15) return 6;
  if (Math.hypot(x, z) < 40) return 0;
  if (plainsAmount(x, z) > 0.5) return vnoise(x * 0.06, z * 0.06) > 0.7 ? 0 : 1;
  const f = fbm(x * 0.03 + 40, z * 0.03 - 20);
  if (f > 0.62) return 2;
  if (f < 0.32) return 1;
  if (vnoise(x * 0.05 + 9, z * 0.05) > 0.85) return 7;
  return 0;
}

/** The shape of the old small island, to spot what you changed on it. */
function oldIslandHeight(x: number, z: number) {
  const r = Math.hypot(x * 1.05, z) + Math.sin(Math.atan2(z, x) * 5) * 3 + Math.sin(Math.atan2(z, x) * 3 + 1) * 2.5;
  let h = 2.5 * (1 - smooth(34, 48, r)) - 5 * smooth(46, 62, r) + 0.6;
  h += 5 * Math.exp(-((x + 14) ** 2 + (z + 12) ** 2) / 160);
  h -= 3.6 * Math.exp(-((x - 14) ** 2 + (z + 4) ** 2) / 40);
  h += Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.35;
  return h;
}

function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** A soft round glow used for lights at night. */
const HALO_TEX = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,230,160,1)");
  gr.addColorStop(0.35, "rgba(255,210,120,0.4)");
  gr.addColorStop(1, "rgba(255,200,100,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
