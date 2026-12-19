// WILDWIND: an open-world adventure. Climb anything, glide with your windcloak, cook at
// campfires, clear Trial Stones and climb the Lookout Spires to fill in your map.

import * as THREE from "three";
import { buildHero, buildMonster, buildOrb, buildRing, type HeroRig, type MonsterKind, type MonsterRig } from "./models";
import {
  addObstacle, buildWorld, CAMPFIRES, CAMPS, fbm, groundY, HALF, inked, obstaclesNear, OLD_GATE, REGION_NAMES, regionAt,
  slopeAt, SNOW_Y, SPIRES, START, toon, TRIALS, VILLAGE, WATER_Y, type BuiltWorld, type Region, type TrialStone,
} from "./world";
import { ARMORS, ARROWS, BOWS, CHESTS, WEAPONS, WIND_WALL, type ArmorId, type ArrowId, type BowId, type GearId, type WeaponId } from "./gear";

// --- Items ----------------------------------------------------------------------------------

type ItemId =
  | "apple" | "puffcap" | "emberPepper" | "frostmint" | "crystal" | "thornSeed" | "wispDust" | "ironhornPlate"
  | "bakedApple" | "puffcapSkewer" | "meadowStew" | "emberCurry" | "frostmintTea" | "thornCrunch" | "glowSoup" | "guardianFeast";

const ITEMS: Record<ItemId, { name: string; emoji: string; eat?: string }> = {
  apple: { name: "Apple", emoji: "🍎", eat: "Heals ½ heart" },
  puffcap: { name: "Puffcap", emoji: "🍄", eat: "Heals ½ heart" },
  emberPepper: { name: "Ember Pepper", emoji: "🌶️" },
  frostmint: { name: "Frostmint", emoji: "🌿" },
  crystal: { name: "Crystal", emoji: "💎" },
  thornSeed: { name: "Thorn Seed", emoji: "🌰" },
  wispDust: { name: "Wisp Dust", emoji: "✨" },
  ironhornPlate: { name: "Ironhorn Plate", emoji: "🛡️" },
  bakedApple: { name: "Baked Apple", emoji: "🍏", eat: "Heals 1 heart" },
  puffcapSkewer: { name: "Puffcap Skewer", emoji: "🍢", eat: "Heals 3 hearts" },
  meadowStew: { name: "Meadow Stew", emoji: "🍲", eat: "Heals 5 hearts" },
  emberCurry: { name: "Ember Curry", emoji: "🍛", eat: "Heals 2 hearts · keeps you warm in the snow for 5 min" },
  frostmintTea: { name: "Frostmint Tea", emoji: "🍵", eat: "Fills stamina · stamina refills twice as fast for 3 min" },
  thornCrunch: { name: "Thorn Crunch", emoji: "🥨", eat: "Double sword damage for 3 min" },
  glowSoup: { name: "Glow Soup", emoji: "🥣", eat: "Heals all hearts · warm and strong for 3 min" },
  guardianFeast: { name: "Guardian Feast", emoji: "🍱", eat: "Heals all · warm, strong and quick stamina for 5 min" },
};

const RECIPES: Array<{ out: ItemId; needs: Array<[ItemId, number]> }> = [
  { out: "bakedApple", needs: [["apple", 1]] },
  { out: "puffcapSkewer", needs: [["puffcap", 2]] },
  { out: "meadowStew", needs: [["apple", 2], ["puffcap", 1]] },
  { out: "emberCurry", needs: [["emberPepper", 1], ["puffcap", 1]] },
  { out: "frostmintTea", needs: [["frostmint", 1], ["apple", 1]] },
  { out: "thornCrunch", needs: [["thornSeed", 2], ["apple", 1]] },
  { out: "glowSoup", needs: [["wispDust", 1], ["puffcap", 1], ["frostmint", 1]] },
  { out: "guardianFeast", needs: [["ironhornPlate", 1], ["emberPepper", 1], ["apple", 2]] },
];

// --- Monsters -----------------------------------------------------------------------------

const MONSTER_INFO: Record<MonsterKind, { name: string; hp: number; speed: number; reach: number; damage: number; aggro: number; drop: ItemId }> = {
  thornling: { name: "Thornling", hp: 4, speed: 3.4, reach: 1.7, damage: 2, aggro: 13, drop: "thornSeed" },
  rockmite: { name: "Rockmite", hp: 6, speed: 2.6, reach: 1.8, damage: 2, aggro: 11, drop: "crystal" },
  gloomwisp: { name: "Gloomwisp", hp: 3, speed: 3.2, reach: 1.6, damage: 1, aggro: 16, drop: "wispDust" },
  ironhorn: { name: "Ironhorn Guardian", hp: 24, speed: 4.2, reach: 2.8, damage: 4, aggro: 18, drop: "ironhornPlate" },
};
const GUARDIANS = [
  { x: 360, z: -60 },
  { x: -60, z: -360 },
  { x: -380, z: 60 },
];

interface Monster {
  kind: MonsterKind;
  rig: MonsterRig;
  x: number;
  z: number;
  y: number;
  hp: number;
  home: { x: number; z: number };
  facing: number;
  alive: boolean;
  respawnAt: number;
  windup: number;
  cooldown: number;
  hurtUntil: number;
  knock: { x: number; z: number };
  wander: { x: number; z: number; until: number };
  walk: number;
  trial?: string;
  night?: boolean;
  dying: number;
  frozenUntil: number;
}

// --- Save ---------------------------------------------------------------------------------

const SAVE_KEY = "wildwind-save-v1";
interface Save {
  x: number; z: number; hp: number; maxHp: number; maxStamina: number;
  inv: Partial<Record<ItemId, number>>; orbs: number; trials: string[]; spires: string[]; time: number;
  fire: { x: number; z: number };
  gear?: Partial<Record<GearId, number>>; weapon?: WeaponId; bow?: BowId; armor?: ArmorId; arrowType?: ArrowId; chests?: string[]; cookbook?: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angleDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

// --- Swaying grass round the player ---------------------------------------------------------

class WildGrass {
  readonly group = new THREE.Group();
  private blades: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;
  private time: { value: number };
  private light: { value: number };
  private center = { x: 1e9, z: 1e9 };

  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.07, 0, 0, 0.07, 0, 0, 0.0, 1, 0.02], 3));
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uLight: { value: 1 } }]),
      vertexShader:
        "uniform float uTime; varying vec3 vC; varying float vH;\n" + THREE.ShaderChunk.fog_pars_vertex +
        "\nvoid main(){ vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.0); float h=position.y; float w=sin(uTime*1.7+wp.x*0.25+wp.z*0.18)*0.5+0.5; float g=sin(uTime*0.6+wp.x*0.04)*0.5+0.5; wp.x += (0.15+w*0.25+g*0.25)*h*h; wp.z -= 0.08*w*h*h; vC=instanceColor; vH=h; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;\n" +
        THREE.ShaderChunk.fog_vertex + "\n}",
      fragmentShader:
        "uniform float uLight; varying vec3 vC; varying float vH;\n" + THREE.ShaderChunk.fog_pars_fragment +
        "\nvoid main(){ vec3 c=mix(vC*0.85, vC*1.12+vec3(0.06,0.06,0.0), smoothstep(0.15,0.95,vH))*uLight; gl_FragColor=vec4(c,1.0);\n" +
        THREE.ShaderChunk.fog_fragment + "\n}",
    });
    this.time = mat.uniforms.uTime;
    this.light = mat.uniforms.uLight;
    this.blades = new THREE.InstancedMesh(geo, mat, 34000);
    this.blades.setColorAt(0, new THREE.Color());
    this.blades.frustumCulled = false;
    this.blades.count = 0;
    this.flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 1200);
    this.flowers.setColorAt(0, new THREE.Color());
    this.flowers.frustumCulled = false;
    this.flowers.count = 0;
    this.group.add(this.blades, this.flowers);
  }

  update(dt: number, x: number, z: number, light: number) {
    this.time.value += dt;
    this.light.value = light;
    (this.flowers.material as THREE.MeshBasicMaterial).color.setScalar(light);
    if (Math.hypot(x - this.center.x, z - this.center.z) < 5) return;
    this.center = { x, z };
    const R = 26;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    const greens = [0x79b456, 0x9ccb62, 0xb9da78, 0x6aa64e];
    const golds = [0xd8b45a, 0xc8a04a, 0xe8c86a, 0xb88a3a];
    const woods = [0x5a9a48, 0x4a8a40, 0x6aa850, 0x3f7a3a];
    const petals = [0xfff6dc, 0xf6d65a, 0xb9c6f6, 0xf4a8c0];
    let n = 0, f = 0, seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const max = this.blades.instanceMatrix.count;
    for (let gz = Math.floor(z - R); gz <= z + R; gz++) {
      for (let gx = Math.floor(x - R); gx <= x + R; gx++) {
        if ((gx - x) ** 2 + (gz - z) ** 2 > R * R) continue;
        const y = groundY(gx + 0.5, gz + 0.5);
        if (y < 1.8 || y > SNOW_Y - 6 || (regionAt(gx, gz) === "frost" && y > 18)) continue;
        if (slopeAt(gx + 0.5, gz + 0.5) > 0.75) continue;
        if (Math.hypot(gx - VILLAGE.x, gz - VILLAGE.z) < 9) continue;
        seed = (Math.abs(gx * 73856093) ^ Math.abs(gz * 19349663)) % 2147483646 || 1;
        const thick = fbm(gx * 0.08 + 5, gz * 0.08, 2);
        const reg = regionAt(gx, gz);
        const pal = reg === "ember" ? golds : reg === "woods" ? woods : greens;
        const per = 3 + Math.floor(thick * 10);
        for (let k = 0; k < per && n < max; k++) {
          const bx = gx + rand(), bz = gz + rand();
          p.set(bx, groundY(bx, bz) - 0.05, bz);
          q.setFromAxisAngle(up, rand() * 6.28);
          const w = 0.45 + rand() * 0.5;
          s.set(w, w * (1.0 + rand() * 0.9) * (0.7 + thick * 0.7), w);
          m.compose(p, q, s);
          this.blades.setMatrixAt(n, m);
          this.blades.setColorAt(n, c.setHex(pal[Math.floor(rand() * 4)]));
          n++;
        }
        if (f < 1200 && reg !== "ember" && rand() < 0.08) {
          const bx = gx + rand(), bz = gz + rand();
          m.compose(p.set(bx, groundY(bx, bz) + 0.6 + rand() * 0.3, bz), q.identity(), s.set(1, 1, 1));
          this.flowers.setMatrixAt(f, m);
          this.flowers.setColorAt(f, c.setHex(petals[Math.floor(rand() * 4)]));
          f++;
        }
      }
    }
    this.blades.count = n;
    this.flowers.count = f;
    this.blades.instanceMatrix.needsUpdate = true;
    this.blades.instanceColor!.needsUpdate = true;
    this.flowers.instanceMatrix.needsUpdate = true;
    this.flowers.instanceColor!.needsUpdate = true;
  }
}

// --- The game ---------------------------------------------------------------------------------

export class WildGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1600);
  private sun = new THREE.DirectionalLight(0xfff1d2, 1.6);
  private hemi = new THREE.HemisphereLight(0xbfe0f4, 0x5a7a44, 0.9);
  private skyUniforms = {
    top: { value: new THREE.Color(0x3f86c8) },
    mid: { value: new THREE.Color(0x8cc1e2) },
    hor: { value: new THREE.Color(0xd3e6e8) },
    warm: { value: new THREE.Color(0xfff1cf) },
    sd: { value: new THREE.Vector3(0, 1, 0) },
  };
  private sky: THREE.Mesh;
  private clouds: THREE.Group[] = [];
  private world: BuiltWorld;
  private grass = new WildGrass();
  private hero: HeroRig;

  // Player
  private pos = new THREE.Vector3(START.x, 0, START.z);
  private vy = 0;
  private onGround = true;
  private facing = Math.PI;
  private hp = 6;
  private maxHp = 6;
  private stamina = 1;
  private maxStamina = 1;
  private exhausted = false;
  private staminaRestAt = 0;
  private climbing = false;
  private gliding = false;
  private swimming = false;
  private fallStartY = 0;
  private walk = 0;
  private swingAt = -10;
  private hurtUntil = 0;
  private knock = { x: 0, z: 0 };
  private lastSafe = { x: START.x, z: START.z };
  private respawnFire = { x: START.x + 4, z: START.z - 3 };
  private fainted = 0;
  private warmUntil = 0;
  private strongUntil = 0;
  private quickUntil = 0;
  private coldTick = 0;
  // Gear
  private gear: Partial<Record<GearId, number>> = { woodSword: 1, tunic: 1 };
  private weapon: WeaponId = "woodSword";
  private bowId?: BowId;
  private armor: ArmorId = "tunic";
  private arrowType: ArrowId = "arrow";
  private bowMode = false;
  private arrows: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; type: ArrowId; dmg: number; life: number }> = [];
  private chestsOpened = new Set<string>();
  private chests: Array<{ id: string; lid: THREE.Object3D; x: number; z: number; y: number }> = [];
  private hasCookbook = false;
  private wall?: THREE.Mesh;
  private bagTab: "weapons" | "bows" | "armor" | "meals" | "materials" | "key" = "weapons";

  // Camera
  private yaw = 0;
  private pitch = 0.32;
  private dist = 7.5;
  private camPos = new THREE.Vector3();

  // Input
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private clicked = false;
  private dragging = false;

  // World state
  private inv: Partial<Record<ItemId, number>> = { apple: 3 };
  private orbs = 0;
  private trialsDone = new Set<string>();
  private spiresDone = new Set<string>();
  private time = 0.3;
  private now = 0;
  private monsters: Monster[] = [];
  private region: Region | "" = "";
  private trial?: { stone: TrialStone; until: number; rings?: THREE.Mesh[]; next?: number; orb?: THREE.Mesh };
  private trialOrbs: Array<{ mesh: THREE.Mesh; stone: TrialStone }> = [];
  private pillars = new Map<string, { x: number; z: number; top: number }>();
  private menu: "" | "cook" | "items" | "map" | "pause" | "orbs" = "";
  private bramTip = 0;
  private toastUntil = 0;
  private lastTime = performance.now();
  private saveAt = 0;
  private cullAt = 0;

  // HUD
  private el: Record<string, HTMLDivElement> = {};
  private mapCanvas?: HTMLCanvasElement;
  private mapBase?: HTMLCanvasElement;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";

    // Sky dome: deep blue on top, hazy at the horizon, a warm glow round the sun.
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1400, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyUniforms,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: "uniform vec3 top,mid,hor,warm,sd; varying vec3 vP; void main(){ float y=max(vP.y,0.0); vec3 c=mix(hor,mid,smoothstep(0.0,0.18,y)); c=mix(c,top,smoothstep(0.18,0.7,y)); float s=max(dot(vP,sd),0.0); c=mix(c,warm,pow(s,6.0)*0.55); c+=vec3(1.0,0.97,0.88)*smoothstep(0.9975,0.999,s); gl_FragColor=vec4(c,1.0); }",
      }),
    );
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog(0xd3e6e8, 90, 700);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.08;
    this.scene.add(this.sun, this.sun.target, this.hemi);

    this.world = buildWorld(this.scene);
    this.scene.add(this.grass.group);
    this.buildClouds();
    this.buildTrialPillars();
    this.buildBram();

    this.hero = buildHero();
    this.scene.add(this.hero.root);

    this.load();
    this.rebuildHero();
    this.buildChests();
    this.buildWindWall();
    this.pos.y = this.surfaceAt(this.pos.x, this.pos.z, 999);
    for (const c of CAMPS) for (let i = 0; i < c.count; i++) this.spawnMonster(c.kind, c.x + (i - c.count / 2) * 3, c.z + (i % 2) * 3);
    GUARDIANS.forEach((g) => this.spawnMonster("ironhorn", g.x, g.z));

    this.buildHud();
    this.bindInput();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pagehide", () => this.save());
    this.resize();
    this.toast("🌄 Welcome to Wildwind! A wind wall surrounds this meadow. Clear the 3 Trial Stones inside to open it!", 7000);
    requestAnimationFrame(() => this.frame());
  }

  // --- Setup -------------------------------------------------------------------------

  private buildClouds() {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const mat = toon(0xffffff, { emissive: 0x7b88a8, emissiveIntensity: 0.25 });
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let c = 0; c < 26; c++) {
      const g = new THREE.Group();
      const parts = 4 + Math.floor(rnd() * 4);
      for (let p = 0; p < parts; p++) {
        const m = new THREE.Mesh(geo, mat);
        const r = 9 + rnd() * 10;
        m.scale.set(r * 1.3, r * 0.75, r);
        m.position.set((p - parts / 2) * 13 + rnd() * 6, rnd() * 7, rnd() * 10);
        g.add(m);
      }
      g.position.set((rnd() - 0.5) * 1400, 150 + rnd() * 70, (rnd() - 0.5) * 1400);
      this.scene.add(g);
      this.clouds.push(g);
    }
  }

  /** Tall stone pillars next to the ring and climbing trials. */
  private buildTrialPillars() {
    for (const t of TRIALS) {
      if (t.kind === "battle") continue;
      const px = t.x + 7, pz = t.z;
      const base = groundY(px, pz);
      const h = t.kind === "climb" ? 24 : 16;
      const pillar = inked(new THREE.CylinderGeometry(1.6, 2.2, h, 9), toon(0x7a8490), 1.03);
      pillar.position.set(px, base + h / 2, pz);
      this.scene.add(pillar);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(2, 1.6, 0.5, 10), toon(0x6ff0e0, { emissive: 0x1a6a60 }));
      cap.position.set(px, base + h + 0.25, pz);
      this.scene.add(cap);
      addObstacle({ x: px, z: pz, r: 2.0, top: h + 0.5, base });
      this.pillars.set(t.id, { x: px, z: pz, top: base + h + 0.5 });
    }
  }

  /** Old Bram, the cook of Kettleford, who gives you tips. */
  private buildBram() {
    const g = new THREE.Group();
    const robe = inked(new THREE.CylinderGeometry(0.3, 0.45, 1.3, 12), toon(0x6a8a4a));
    robe.position.y = 0.65;
    const head = inked(new THREE.SphereGeometry(0.27, 14, 10), toon(0xe8b48c));
    head.position.y = 1.55;
    const beard = inked(new THREE.ConeGeometry(0.2, 0.45, 10), toon(0xeeeeee));
    beard.position.set(0, 1.3, 0.16);
    beard.rotation.x = Math.PI;
    const hat = inked(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 12), toon(0xf4f0e8));
    hat.position.y = 1.85;
    g.add(robe, head, beard, hat);
    const x = VILLAGE.x + 3, z = VILLAGE.z + 2;
    g.position.set(x, groundY(x, z), z);
    g.rotation.y = 2.2;
    this.scene.add(g);
  }

  private spawnMonster(kind: MonsterKind, x: number, z: number, extra: Partial<Monster> = {}): Monster {
    const rig = buildMonster(kind);
    if (kind === "ironhorn") rig.root.scale.setScalar(1.4);
    this.scene.add(rig.root);
    const m: Monster = {
      kind, rig, x, z, y: groundY(x, z), hp: MONSTER_INFO[kind].hp, home: { x, z }, facing: Math.random() * 6, alive: true,
      respawnAt: 0, windup: 0, cooldown: 0, hurtUntil: 0, knock: { x: 0, z: 0 }, wander: { x, z, until: 0 }, walk: 0, dying: 0, frozenUntil: 0, ...extra,
    };
    this.monsters.push(m);
    return m;
  }

  // --- Input -------------------------------------------------------------------------

  private bindInput() {
    const canvas = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 2) {
        this.dragging = true;
        return;
      }
      if (e.button !== 0 || this.menu) return;
      if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
      this.clicked = true;
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 2) this.dragging = false;
    });
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas || this.dragging) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      }
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.dist = clamp(this.dist + Math.sign(e.deltaY) * 0.8, 3, 16);
    }, { passive: false });
    document.addEventListener("pointerlockchange", () => {
      if (document.pointerLockElement !== canvas && !this.menu) this.el.hint.style.display = "block";
      else this.el.hint.style.display = "none";
    });
  }

  private justPressed(code: string) {
    return this.pressed.has(code);
  }

  // --- Main loop ---------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.lastTime) / 1000);
    this.lastTime = t;
    this.now += dt;

    if (this.justPressed("Escape") || this.justPressed("KeyP")) this.toggleMenu(this.menu ? "" : "pause");
    else if (this.justPressed("KeyM")) this.toggleMenu(this.menu === "map" ? "" : "map");
    else if (this.justPressed("KeyI") || this.justPressed("KeyL") || this.justPressed("Tab")) this.toggleMenu(this.menu === "items" ? "" : "items");

    if (this.menu) this.updateMenu();
    else this.update(dt);

    this.updateLighting(dt);
    this.updateCamera(dt);
    this.updateHud();
    this.renderer.render(this.scene, this.camera);
    this.pressed.clear();
    this.mouseDX = this.mouseDY = 0;
    this.clicked = false;
    if (this.now > this.saveAt) {
      this.saveAt = this.now + 5;
      this.save();
    }
  }

  private update(dt: number) {
    this.time = (this.time + dt / 720) % 1;
    if (this.fainted > 0) {
      this.fainted -= dt;
      if (this.fainted <= 0) this.revive();
      return;
    }
    this.updatePlayer(dt);
    this.updateMonsters(dt);
    this.updateTrial(dt);
    this.updateArrows(dt);
    this.updateWindWall();
    this.updateInteract();
    this.updateWorldBits(dt);
    this.grass.update(dt, this.pos.x, this.pos.z, 1 - this.nightAmount() * 0.7);
  }

  // --- Player --------------------------------------------------------------------------

  /** The ground (or the top of a tree, tower or house) under you. */
  private surfaceAt(x: number, z: number, y: number): number {
    let s = groundY(x, z);
    for (const o of obstaclesNear(x, z)) {
      if (Math.hypot(x - o.x, z - o.z) > o.r) continue;
      const top = o.base + o.top;
      if (y >= top - 0.6) s = Math.max(s, top);
    }
    return s;
  }

  private useStamina(amount: number) {
    this.stamina = Math.max(0, this.stamina - amount);
    this.staminaRestAt = this.now + 0.6;
    if (this.stamina <= 0) this.exhausted = true;
  }

  private updatePlayer(dt: number) {
    const k = this.keys;
    let ix = 0, iz = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) iz -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) iz += 1;
    if (k.has("KeyA")) ix -= 1;
    if (k.has("KeyD")) ix += 1;
    if (k.has("ArrowLeft")) this.yaw += dt * 2.2;
    if (k.has("ArrowRight")) this.yaw -= dt * 2.2;
    const len = Math.hypot(ix, iz);
    // Turn the input round to match the camera.
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let dx = 0, dz = 0;
    if (len > 0) {
      dx = (ix * cos + iz * sin) / len;
      dz = (-ix * sin + iz * cos) / len;
    }
    const moving = len > 0;
    const ground = this.surfaceAt(this.pos.x, this.pos.z, this.pos.y);
    const inWater = ground < WATER_Y - 0.9 && this.pos.y <= WATER_Y - 0.5;
    const sprint = (k.has("ShiftLeft") || k.has("ShiftRight")) && moving && this.onGround && !this.exhausted && !inWater;

    // Jump, or open the windcloak in the air.
    if (this.justPressed("Space")) {
      if (this.onGround && !inWater && !this.exhausted) {
        this.vy = 7.5;
        this.onGround = false;
        this.climbing = false;
        this.fallStartY = this.pos.y;
      } else if (this.climbing && this.stamina > 0.1) {
        // Leap up the cliff.
        this.useStamina(0.12);
        this.vy = 6;
        this.onGround = false;
      } else if (!this.onGround && !inWater) {
        this.gliding = !this.gliding && this.stamina > 0;
      }
    }

    let speed = this.exhausted ? 3 : sprint ? 9 : 5.4;
    if (this.gliding) speed = 8.5;
    if (inWater) speed = this.exhausted ? 1.4 : 3.2;
    this.swimming = inWater;

    // Knockback from hits.
    this.pos.x += this.knock.x * dt;
    this.pos.z += this.knock.z * dt;
    this.knock.x *= Math.exp(-dt * 7);
    this.knock.z *= Math.exp(-dt * 7);

    let nx = this.pos.x + dx * speed * dt;
    let nz = this.pos.z + dz * speed * dt;
    this.climbing = false;

    // Bumping into trees, towers and houses: climb them, or slide round.
    for (const o of obstaclesNear(nx, nz)) {
      const top = o.base + o.top;
      if (this.pos.y >= top - 0.3) continue;
      const ox = nx - o.x, oz = nz - o.z;
      const d = Math.hypot(ox, oz);
      const minD = o.r + 0.35;
      if (d >= minD || d === 0) continue;
      nx = o.x + (ox / d) * minD;
      nz = o.z + (oz / d) * minD;
      // Pushing into it: climb!
      if (moving && (dx * -ox + dz * -oz) / d > 0.4 && !this.exhausted && !inWater) {
        this.climbing = true;
        this.facing = Math.atan2(-ox, -oz);
        this.pos.y = Math.min(top + 0.05, this.pos.y + 2.6 * dt);
        this.vy = 0;
        this.useStamina(0.07 * dt);
        if (this.pos.y >= top) {
          // Pull up onto the top.
          nx = o.x + (ox / d) * (o.r * 0.5);
          nz = o.z + (oz / d) * (o.r * 0.5);
        }
      }
    }

    // Steep ground: climb it slowly using stamina.
    const here = groundY(this.pos.x, this.pos.z);
    const there = groundY(nx, nz);
    const step = Math.hypot(nx - this.pos.x, nz - this.pos.z);
    if (!this.climbing && moving && step > 0 && this.pos.y <= here + 0.4) {
      const rise = there - here;
      if (rise / step > 1.0) {
        if (this.exhausted) {
          nx = this.pos.x;
          nz = this.pos.z;
        } else {
          this.climbing = true;
          const allowed = (2.6 * dt) / rise;
          if (allowed < 1) {
            nx = this.pos.x + (nx - this.pos.x) * allowed;
            nz = this.pos.z + (nz - this.pos.z) * allowed;
          }
          this.useStamina(0.07 * dt);
        }
      }
    }
    // Hanging on a cliff without moving still uses a little stamina; with none left, you slide down.
    if (!moving && this.onGround && slopeAt(this.pos.x, this.pos.z) > 1.1 && !inWater) {
      if (this.exhausted) {
        const e = 1;
        const gx = groundY(this.pos.x + e, this.pos.z) - groundY(this.pos.x - e, this.pos.z);
        const gz = groundY(this.pos.x, this.pos.z + e) - groundY(this.pos.x, this.pos.z - e);
        const gl = Math.hypot(gx, gz) || 1;
        nx -= (gx / gl) * 4 * dt;
        nz -= (gz / gl) * 4 * dt;
      } else {
        this.climbing = true;
        this.useStamina(0.03 * dt);
      }
    }
    nx = clamp(nx, -HALF + 4, HALF - 4);
    nz = clamp(nz, -HALF + 4, HALF - 4);
    this.pos.x = nx;
    this.pos.z = nz;

    // Up and down.
    const surf = this.surfaceAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.climbing) {
      this.onGround = true;
      this.gliding = false;
      if (this.pos.y < surf) this.pos.y = surf;
      this.fallStartY = this.pos.y;
    } else if (inWater) {
      this.pos.y = WATER_Y - 0.6;
      this.vy = 0;
      this.onGround = false;
      this.gliding = false;
      this.fallStartY = this.pos.y;
      if (moving) this.useStamina(0.1 * dt);
      if (this.exhausted && this.stamina <= 0) {
        // Too tired to swim: back to shore.
        this.damage(2, 0, 0, false);
        this.pos.set(this.lastSafe.x, this.surfaceAt(this.lastSafe.x, this.lastSafe.z, 999), this.lastSafe.z);
        this.stamina = this.maxStamina * 0.5;
        this.exhausted = false;
        this.toast("💦 Too tired to swim! You washed back to shore.");
      }
    } else {
      const wasGround = this.onGround;
      if (wasGround && this.pos.y - surf < 0.7 && this.vy <= 0) {
        // Walking down hills: stay on the ground.
        this.pos.y = surf;
        this.vy = 0;
      } else {
        if (wasGround) this.fallStartY = this.pos.y;
        this.onGround = false;
        this.vy -= (this.vy > 0 ? 22 : 30) * dt;
        if (this.gliding) {
          this.vy = Math.max(this.vy, -2.2);
          this.useStamina(0.085 * dt);
          if (this.stamina <= 0) this.gliding = false;
        }
        this.pos.y += this.vy * dt;
        if (this.pos.y <= surf) {
          const fell = this.fallStartY - surf;
          this.pos.y = surf;
          this.vy = 0;
          this.onGround = true;
          if (!this.gliding && fell > 11) {
            const hurt = Math.min(this.maxHp, Math.ceil((fell - 11) / 3) + 1);
            this.damage(hurt, 0, 0, false);
            this.toast("💥 Ouch! That was a long fall. Open your windcloak with SPACE in the air!");
          }
          this.gliding = false;
        }
        if (this.gliding) this.fallStartY = this.pos.y;
      }
    }

    // Stamina.
    if (sprint) this.useStamina(0.2 * dt);
    if (this.onGround && !this.climbing && !sprint && !inWater && this.now > this.staminaRestAt) {
      const rate = this.now < this.quickUntil ? 0.8 : 0.4;
      this.stamina = Math.min(this.maxStamina, this.stamina + rate * dt);
      if (this.stamina >= this.maxStamina) this.exhausted = false;
    }

    if (this.onGround && !inWater && !this.climbing && groundY(this.pos.x, this.pos.z) > 0.5) {
      this.lastSafe = { x: this.pos.x, z: this.pos.z };
    }

    // Cold in the Frostpeaks without a warm meal.
    if (regionAt(this.pos.x, this.pos.z) === "frost" && this.pos.y > 18 && this.now > this.warmUntil && !ARMORS[this.armor].warm) {
      this.coldTick += dt;
      if (this.coldTick > 5) {
        this.coldTick = 0;
        this.damage(1, 0, 0, false);
        this.toast("🥶 Brrr! It's freezing up here. Eat an Ember Curry or wear a Snowfur Coat to stay warm.");
      }
    } else this.coldTick = 0;

    // Switch between sword and bow (X), and arrow type (Z).
    if (this.justPressed("KeyX")) {
      if (!this.bowId) this.toast("You don't have a bow yet. Look for treasure chests! 🎁");
      else {
        this.bowMode = !this.bowMode;
        this.toast(this.bowMode ? `🏹 Bow out! Click or F to shoot ${ARROWS[this.arrowType].name}s · Z changes arrows` : "🗡️ Sword out!");
      }
    }
    if (this.justPressed("KeyZ")) {
      const kinds = (Object.keys(ARROWS) as ArrowId[]).filter((a) => (this.gear[a] ?? 0) > 0);
      if (kinds.length) {
        this.arrowType = kinds[(kinds.indexOf(this.arrowType) + 1) % kinds.length];
        this.toast(`${ARROWS[this.arrowType].emoji} ${ARROWS[this.arrowType].name}s ×${this.gear[this.arrowType]}`);
      }
    }
    // Sword swing or bow shot.
    if ((this.clicked || this.justPressed("KeyJ") || this.justPressed("KeyF")) && this.now - this.swingAt > 0.42 && !this.climbing && !this.swimming) {
      if (this.bowMode && this.bowId) {
        this.swingAt = this.now;
        this.shootArrow();
      } else if (!this.gliding) {
        this.swingAt = this.now;
        this.hitMonsters();
      }
    }

    // Model.
    if (moving && !this.climbing) this.facing += angleDiff(Math.atan2(dx, dz), this.facing) * Math.min(1, dt * 12);
    this.animateHero(dt, moving, speed);
  }

  private animateHero(dt: number, moving: boolean, speed: number) {
    const h = this.hero;
    h.root.position.copy(this.pos);
    h.root.rotation.y = this.facing;
    h.glider.visible = this.gliding;
    this.walk += dt * (moving ? speed * 1.7 : 0);
    const swing = this.now - this.swingAt < 0.3 ? (this.now - this.swingAt) / 0.3 : -1;
    const s = Math.sin(this.walk);
    h.body.rotation.x = this.swimming ? 1.1 : 0;
    h.body.position.y = this.swimming ? 0.3 : moving && this.onGround ? Math.abs(s) * 0.05 : 0;
    if (this.climbing) {
      const c = Math.sin(this.now * 8);
      h.armL.rotation.set(-2.6 + c * 0.3, 0, 0);
      h.armR.rotation.set(-2.6 - c * 0.3, 0, 0);
      h.legL.rotation.x = -0.5 + c * 0.4;
      h.legR.rotation.x = -0.5 - c * 0.4;
    } else if (this.gliding) {
      h.armL.rotation.set(-3.0, 0, -0.2);
      h.armR.rotation.set(-3.0, 0, 0.2);
      h.legL.rotation.x = 0.3;
      h.legR.rotation.x = 0.5;
    } else if (this.swimming) {
      const c = Math.sin(this.now * 5);
      h.armL.rotation.set(-2 + c, 0, 0);
      h.armR.rotation.set(-2 - c, 0, 0);
      h.legL.rotation.x = c * 0.5;
      h.legR.rotation.x = -c * 0.5;
    } else {
      const amt = moving ? Math.min(1, speed / 6) : 0;
      h.legL.rotation.x = s * 0.7 * amt;
      h.legR.rotation.x = -s * 0.7 * amt;
      h.armL.rotation.set(-s * 0.6 * amt, 0, 0);
      h.armR.rotation.set(s * 0.6 * amt, 0, 0);
      if (!this.onGround) {
        h.legL.rotation.x = -0.6;
        h.legR.rotation.x = 0.3;
        h.armL.rotation.set(-0.8, 0, -0.4);
      }
    }
    if (swing >= 0 && !this.bowMode) {
      // Big sideways slash.
      h.armR.rotation.set(-1.4, 1.2 - swing * 2.6, 0);
    }
    if (this.bowMode && !this.climbing && !this.swimming && !this.gliding) {
      // Aiming: bow arm out front, string hand pulled back.
      h.armL.rotation.set(-1.5, 0, 0);
      h.armR.rotation.set(-1.4, 0.4, 0);
    }
    h.sword.visible = !this.gliding && !this.swimming && !this.bowMode;
    h.bow.visible = this.bowMode && !this.swimming && !this.climbing;
    h.head.rotation.y = Math.sin(this.now * 0.5) * 0.15;
    h.tufts.forEach((t, i) => (t.rotation.y = Math.sin(this.now * 5 + i) * 0.12));
    // Flash when hurt.
    h.root.visible = !(this.now < this.hurtUntil && Math.floor(this.now * 14) % 2 === 0);
  }

  private damage(halves: number, fromX: number, fromZ: number, armor = true) {
    if (this.now < this.hurtUntil || this.fainted > 0) return;
    if (armor) halves = Math.max(1, halves - ARMORS[this.armor].defense);
    this.hp = Math.max(0, this.hp - halves);
    this.hurtUntil = this.now + 0.9;
    if (fromX || fromZ) {
      const dx = this.pos.x - fromX, dz = this.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
      this.knock = { x: (dx / d) * 9, z: (dz / d) * 9 };
    }
    if (this.hp <= 0) {
      this.fainted = 2.5;
      this.gliding = false;
      this.hero.root.rotation.z = Math.PI / 2;
      this.toast("💫 You fainted! Waking up at your last campfire...", 2500);
    }
  }

  private revive() {
    this.hero.root.rotation.z = 0;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.exhausted = false;
    const f = this.respawnFire;
    this.pos.set(f.x + 2, 0, f.z + 2);
    this.pos.y = this.surfaceAt(this.pos.x, this.pos.z, 999);
    this.onGround = true;
    this.vy = 0;
    if (this.trial) this.failTrial("You fainted.");
  }

  // --- Monsters --------------------------------------------------------------------

  private hitMonsters() {
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    const w = WEAPONS[this.weapon];
    const dmg = w.damage * (this.now < this.strongUntil ? 2 : 1);
    const reach = 2.2 + w.length * 0.5;
    for (const m of this.monsters) {
      if (!m.alive || m.dying > 0) continue;
      const dx = m.x - this.pos.x, dz = m.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const big = m.kind === "ironhorn" ? 1.5 : 0;
      if (d > reach + big || Math.abs(m.y + (m.kind === "gloomwisp" ? 1.4 : 0.5) - this.pos.y) > 2.5) continue;
      if (d > 0.8 && (dx * fx + dz * fz) / d < (this.weapon === "thornBlade" ? -0.1 : 0.2)) continue;
      m.hp -= dmg;
      m.hurtUntil = this.now + 0.3;
      m.windup = 0;
      const kb = m.kind === "ironhorn" ? 3 : 10;
      m.knock = { x: (dx / (d || 1)) * kb, z: (dz / (d || 1)) * kb };
      if (m.hp <= 0) this.defeat(m);
    }
  }

  private defeat(m: Monster) {
    m.dying = 0.5;
    const info = MONSTER_INFO[m.kind];
    const count = m.kind === "ironhorn" ? 1 : 1 + (Math.random() < 0.35 ? 1 : 0);
    this.give(info.drop, count);
    if (m.kind === "ironhorn") this.give("crystal", 5);
    if (Math.random() < 0.3) this.give("apple", 1);
    this.toast(`⚔️ ${info.name} defeated! +${count} ${ITEMS[info.drop].emoji} ${ITEMS[info.drop].name}`);
  }

  private updateMonsters(dt: number) {
    const night = this.nightAmount() > 0.55;
    // Gloomwisps drift in at night.
    const wisps = this.monsters.filter((m) => m.night && m.alive);
    if (night && wisps.length < 5 && Math.random() < dt * 0.4 && Math.hypot(this.pos.x - VILLAGE.x, this.pos.z - VILLAGE.z) > 60) {
      const a = Math.random() * Math.PI * 2;
      const x = this.pos.x + Math.cos(a) * 30, z = this.pos.z + Math.sin(a) * 30;
      if (groundY(x, z) > 1) this.spawnMonster("gloomwisp", x, z, { night: true });
    }
    for (const m of this.monsters) {
      if (!m.alive) {
        if (!m.night && !m.trial && this.now > m.respawnAt && Math.hypot(m.home.x - this.pos.x, m.home.z - this.pos.z) > 60) {
          m.alive = true;
          m.hp = MONSTER_INFO[m.kind].hp;
          m.x = m.home.x;
          m.z = m.home.z;
          m.rig.root.visible = true;
          m.rig.root.scale.setScalar(m.kind === "ironhorn" ? 1.4 : 1);
        }
        continue;
      }
      if (m.night && !night) m.dying = Math.max(m.dying, 0.01);
      if (m.dying > 0) {
        m.dying -= dt;
        const base = m.kind === "ironhorn" ? 1.4 : 1;
        m.rig.root.scale.setScalar(Math.max(0.01, (m.dying / 0.5) * base));
        m.rig.root.rotation.y += dt * 12;
        if (m.dying <= 0) {
          m.alive = false;
          m.rig.root.visible = false;
          m.respawnAt = this.now + 150;
          if (m.night || m.trial) {
            this.scene.remove(m.rig.root);
            this.monsters.splice(this.monsters.indexOf(m), 1);
          }
        }
        continue;
      }
      const info = MONSTER_INFO[m.kind];
      const dx = this.pos.x - m.x, dz = this.pos.z - m.z;
      const d = Math.hypot(dx, dz);
      const far = d > 120;
      m.rig.root.visible = !far;
      if (far) continue;
      m.x += m.knock.x * dt;
      m.z += m.knock.z * dt;
      m.knock.x *= Math.exp(-dt * 8);
      m.knock.z *= Math.exp(-dt * 8);
      m.cooldown -= dt;
      if (this.now < m.frozenUntil) {
        m.rig.root.position.set(m.x, m.y, m.z);
        continue;
      }
      const chasing = (d < info.aggro || m.trial) && this.fainted <= 0 && Math.abs(this.pos.y - m.y) < 8 && !this.swimming;
      let moveX = 0, moveZ = 0, spd = 0;
      if (chasing) {
        m.facing += angleDiff(Math.atan2(dx, dz), m.facing) * Math.min(1, dt * 8);
        if (m.windup > 0) {
          m.windup -= dt;
          if (m.windup <= 0) {
            m.cooldown = m.kind === "ironhorn" ? 1.6 : 1.1;
            if (d < info.reach + 0.6) this.damage(info.damage, m.x, m.z);
          }
        } else if (d < info.reach && m.cooldown <= 0) {
          m.windup = m.kind === "ironhorn" ? 0.7 : 0.45;
        } else if (d > info.reach * 0.8) {
          moveX = dx / d;
          moveZ = dz / d;
          spd = info.speed;
        }
      } else {
        // Wander round home.
        if (this.now > m.wander.until) {
          m.wander = { x: m.home.x + (Math.random() - 0.5) * 14, z: m.home.z + (Math.random() - 0.5) * 14, until: this.now + 3 + Math.random() * 4 };
        }
        const wx = m.wander.x - m.x, wz = m.wander.z - m.z, wd = Math.hypot(wx, wz);
        if (wd > 0.6) {
          moveX = wx / wd;
          moveZ = wz / wd;
          spd = info.speed * 0.4;
          m.facing += angleDiff(Math.atan2(wx, wz), m.facing) * Math.min(1, dt * 4);
        }
      }
      if (spd > 0) {
        const nx = m.x + moveX * spd * dt, nz = m.z + moveZ * spd * dt;
        const ny = groundY(nx, nz);
        if ((m.kind === "gloomwisp" || (ny > 0.3 && Math.abs(ny - groundY(m.x, m.z)) < 1.2)) && Math.hypot(nx - m.home.x, nz - m.home.z) < 60) {
          m.x = nx;
          m.z = nz;
        }
      }
      m.y = groundY(m.x, m.z);
      m.walk += dt * spd * 3;
      const r = m.rig;
      r.root.position.set(m.x, m.y + (m.kind === "gloomwisp" ? Math.sin(this.now * 2 + m.home.x) * 0.3 : 0), m.z);
      r.root.rotation.y = m.facing;
      r.legs.forEach((l, i) => (l.rotation.x = Math.sin(m.walk + i * Math.PI) * 0.6));
      r.body.position.y = m.windup > 0 ? -0.1 : Math.abs(Math.sin(m.walk)) * 0.06;
      r.body.rotation.x = m.windup > 0 ? -0.35 : m.cooldown > 0.7 ? 0.3 : 0;
      if (r.weapon) r.weapon.rotation.x = m.windup > 0 ? -1.2 : 0.6;
      r.root.visible = !(this.now < m.hurtUntil && Math.floor(this.now * 20) % 2 === 0);
    }
  }

  // --- Trials ------------------------------------------------------------------------

  private startTrial(stone: TrialStone) {
    const until = this.now + (stone.kind === "battle" ? 120 : stone.kind === "rings" ? 100 : 60);
    this.trial = { stone, until };
    if (stone.kind === "battle") {
      const kind: MonsterKind = regionAt(stone.x, stone.z) === "frost" || regionAt(stone.x, stone.z) === "ember" ? "rockmite" : "thornling";
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        this.spawnMonster(kind, stone.x + Math.cos(a) * 8, stone.z + Math.sin(a) * 8, { trial: stone.id });
      }
      this.toast(`⚔️ ${stone.name}: defeat all 3 monsters!`, 4000);
    } else if (stone.kind === "rings") {
      const p = this.pillars.get(stone.id)!;
      const rings: THREE.Mesh[] = [];
      const dirX = Math.sign(START.x - stone.x) || 1;
      for (let i = 0; i < 5; i++) {
        const ring = buildRing();
        const rx = p.x + dirX * (12 + i * 11), rz = p.z + Math.sin(i) * 6;
        const ry = Math.max(groundY(rx, rz) + 2.5, p.top - 2 - i * 2.4);
        ring.position.set(rx, ry, rz);
        ring.rotation.y = Math.PI / 2;
        this.scene.add(ring);
        rings.push(ring);
      }
      this.trial.rings = rings;
      this.trial.next = 0;
      this.toast(`🪂 ${stone.name}: climb the pillar, then glide through all 5 rings!`, 5000);
    } else {
      const p = this.pillars.get(stone.id)!;
      const orb = buildOrb();
      orb.position.set(p.x, p.top + 1.2, p.z);
      this.scene.add(orb);
      this.trial.orb = orb;
      this.toast(`🧗 ${stone.name}: climb to the orb on top of the pillar before time runs out!`, 5000);
    }
  }

  private updateTrial(dt: number) {
    for (const o of this.trialOrbs) o.mesh.rotation.y += dt * 2;
    const t = this.trial;
    if (!t) return;
    const s = t.stone;
    if (this.now > t.until) return this.failTrial("Out of time!");
    if (Math.hypot(this.pos.x - s.x, this.pos.z - s.z) > 110) return this.failTrial("You went too far away.");
    if (s.kind === "battle") {
      if (!this.monsters.some((m) => m.trial === s.id && m.alive && m.dying <= 0)) this.winTrial();
    } else if (s.kind === "rings" && t.rings) {
      t.rings.forEach((r, i) => {
        r.rotation.z += dt;
        (r.material as THREE.MeshBasicMaterial).color.set(i < t.next! ? 0x5a6a70 : i === t.next ? 0xffe060 : 0x6ff0e0);
      });
      const r = t.rings[t.next!];
      if (r && this.pos.distanceTo(r.position) < 3.2) {
        t.next!++;
        if (t.next! >= t.rings.length) this.winTrial();
        else this.toast(`💫 Ring ${t.next} of 5!`);
      }
    } else if (s.kind === "climb" && t.orb) {
      t.orb.rotation.y += dt * 2;
      const p = this.pillars.get(s.id)!;
      if (this.pos.y > p.top - 0.5 && Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < 3) this.winTrial();
    }
  }

  private endTrial() {
    const t = this.trial;
    if (!t) return;
    t.rings?.forEach((r) => this.scene.remove(r));
    if (t.orb) this.scene.remove(t.orb);
    for (const m of this.monsters.filter((x) => x.trial === t.stone.id)) {
      this.scene.remove(m.rig.root);
      this.monsters.splice(this.monsters.indexOf(m), 1);
    }
    this.trial = undefined;
  }

  private failTrial(why: string) {
    const name = this.trial?.stone.name;
    this.endTrial();
    this.toast(`❌ ${name} failed: ${why} Try again at the stone!`, 4000);
  }

  private winTrial() {
    const s = this.trial!.stone;
    this.endTrial();
    this.trialsDone.add(s.id);
    this.orbs++;
    const glow = this.world.trialGlows.get(s.id);
    if (glow) (glow.material as THREE.MeshBasicMaterial).color.set(0xffe080);
    this.toast(`🔮 ${s.name} cleared! You got a Wind Pearl (${this.orbs}). Trade 4 Wind Pearls at any Trial Stone for a heart or more stamina!`, 6000);
    this.save();
  }

  // --- Things you can press E on ---------------------------------------------------

  private updateInteract() {
    const p = this.pos;
    let prompt = "";
    let act: (() => void) | undefined;
    const near = (x: number, z: number, r: number) => Math.hypot(p.x - x, p.z - z) < r;

    for (const s of SPIRES) {
      const top = groundY(s.x, s.z) + s.height + 0.8;
      if (!this.spiresDone.has(s.id) && near(s.x, s.z, 4) && p.y > top - 1) {
        this.spiresDone.add(s.id);
        this.mapBase = undefined;
        this.toast(`🗼 ${s.name} reached! Your map shows more of the land now. You can fast travel here from the map (M).`, 6000);
        this.save();
      }
    }
    for (const c of CAMPFIRES) {
      if (near(c.x, c.z, 3)) {
        prompt = "E  Cook at the campfire 🍳";
        act = () => {
          this.respawnFire = { x: c.x, z: c.z };
          this.toggleMenu("cook");
        };
      }
    }
    if (near(VILLAGE.x + 3, VILLAGE.z + 2, 3)) {
      prompt = "E  Talk to Old Bram 👴";
      act = () => this.talkBram();
    }
    for (const t of TRIALS) {
      if (!near(t.x, t.z, 4.5)) continue;
      if (this.orbs >= 4) {
        prompt = this.trialsDone.has(t.id) ? "E  Trade 4 Wind Pearls 🔮" : "E  Start the trial · R  Trade 4 Wind Pearls 🔮";
        if (this.justPressed("KeyR") || this.trialsDone.has(t.id)) {
          if (this.justPressed("KeyR") || this.justPressed("KeyE")) this.toggleMenu("orbs");
        }
      } else prompt = this.trialsDone.has(t.id) ? `✓ ${t.name} cleared` : `E  Start the ${t.name} 💠`;
      if (!this.trialsDone.has(t.id) && !this.trial) act = () => this.startTrial(t);
      if (this.trial?.stone.id === t.id) prompt = "Trial in progress!";
    }
    for (const c of this.chests) {
      if (!this.chestsOpened.has(c.id) && near(c.x, c.z, 2.4) && Math.abs(c.y - p.y) < 2.5) {
        prompt = "E  Open the treasure chest 🎁";
        act = () => this.openChest(c.id);
      }
    }
    for (const tree of this.world.appleTrees) {
      if (this.now >= tree.regrowAt && near(tree.x, tree.z, 3.6)) {
        prompt = "E  Pick apples 🍎";
        act = () => {
          tree.apples.forEach((a) => (a.visible = false));
          tree.regrowAt = this.now + 240;
          this.give("apple", 3);
          this.toast("🍎 +3 Apples");
        };
      }
    }
    for (const pk of this.world.pickups) {
      if (this.now >= pk.takenUntil && near(pk.x, pk.z, 1.8) && Math.abs(pk.y - p.y) < 2) {
        prompt = `E  Pick up ${ITEMS[pk.id].emoji} ${ITEMS[pk.id].name}`;
        act = () => {
          pk.mesh.visible = false;
          pk.takenUntil = this.now + 300;
          this.give(pk.id, 1);
          this.toast(`${ITEMS[pk.id].emoji} +1 ${ITEMS[pk.id].name}`);
        };
      }
    }
    this.el.prompt.textContent = prompt;
    this.el.prompt.style.display = prompt ? "block" : "none";
    if (act && this.justPressed("KeyE")) act();
  }

  private talkBram() {
    if (!this.hasCookbook) {
      this.hasCookbook = true;
      this.toast("👴 Old Bram: Here, take my Kettleford Cookbook! It has every recipe I know. (New key item!)", 6000);
      return;
    }
    const tips = [
      "Old Bram: Welcome to Kettleford, Wren! Cook at any campfire. Mix apples and Puffcaps for a hearty Meadow Stew.",
      "Old Bram: Climb any cliff, tree or tower by walking into it. Watch your stamina wheel!",
      "Old Bram: Jump off something high and press SPACE in the air to open your windcloak.",
      "Old Bram: The Frostpeaks up north are freezing. An Ember Curry keeps you warm. Ember Peppers grow in the Ember Hills to the east.",
      "Old Bram: Climb the four Lookout Spires and your map fills in. Then you can fast travel to them.",
      "Old Bram: Trial Stones give Wind Pearls. Four orbs buy you an extra heart or more stamina!",
      "Old Bram: Gloomwisps come out at night. Beat them for Wisp Dust. Glow Soup is the best meal around!",
      "Old Bram: Three Ironhorn Guardians roam the far corners of the land. Their plates make the Guardian Feast!",
    ];
    this.toast(tips[this.bramTip % tips.length], 7000);
    this.bramTip++;
  }

  private updateWorldBits(dt: number) {
    // Only show apples and pickups that are near (faraway ones are too small to see anyway).
    if (this.now > this.cullAt) {
      this.cullAt = this.now + 0.4;
      const px = this.pos.x, pz = this.pos.z;
      for (const tree of this.world.appleTrees) {
        const show = this.now >= tree.regrowAt && Math.abs(tree.x - px) < 90 && Math.abs(tree.z - pz) < 90;
        if (tree.apples[0].visible !== show) tree.apples.forEach((a) => (a.visible = show));
      }
      for (const pk of this.world.pickups) pk.mesh.visible = this.now >= pk.takenUntil && Math.abs(pk.x - px) < 70 && Math.abs(pk.z - pz) < 70;
    }
    this.world.fires.forEach((f, i) => {
      const s = 1 + Math.sin(this.now * 10 + i) * 0.12;
      f.scale.set(s, 1 + Math.sin(this.now * 13 + i) * 0.2, s);
    });
    for (const [, gem] of this.world.spireTops) gem.rotation.y += dt;
    for (const [id, glow] of this.world.trialGlows) {
      (glow.material as THREE.MeshBasicMaterial).opacity = this.trialsDone.has(id) ? 0.5 : 0.55 + Math.sin(this.now * 2) * 0.2;
    }
    const reg = regionAt(this.pos.x, this.pos.z);
    if (reg !== this.region) {
      this.region = reg;
      this.el.region.textContent = REGION_NAMES[reg];
      this.el.region.style.opacity = "1";
      setTimeout(() => (this.el.region.style.opacity = "0"), 3500);
    }
  }

  // --- Gear, chests, bow and the wind wall -------------------------------------------

  private rebuildHero() {
    const a = ARMORS[this.armor], w = WEAPONS[this.weapon];
    const old = this.hero;
    this.scene.remove(old.root);
    this.hero = buildHero({ tunic: a.tunic, trim: a.trim, pads: a.pads, blade: w.blade, length: w.length, bow: this.bowId ? BOWS[this.bowId].color : undefined });
    this.scene.add(this.hero.root);
    this.hero.root.position.copy(this.pos);
    this.hero.root.rotation.y = this.facing;
  }

  private buildChests() {
    for (const c of CHESTS) {
      const spire = c.top ? SPIRES.find((s) => s.id === c.top) : undefined;
      const x = c.x + (spire ? 1.3 : 0), z = c.z + (spire ? 1.3 : 0);
      const y = spire ? groundY(spire.x, spire.z) + spire.height + 0.8 : groundY(x, z);
      const g = new THREE.Group();
      const box = inked(new THREE.BoxGeometry(1.1, 0.6, 0.75), toon(0x8a5a32), 1.05);
      box.position.y = 0.3;
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.1, 0.79), toon(0xe0b040));
      band.position.y = 0.45;
      const lid = new THREE.Group();
      lid.position.set(0, 0.6, -0.37);
      const lidMesh = inked(new THREE.CylinderGeometry(0.37, 0.37, 1.1, 12, 1, false, 0, Math.PI), toon(0x9a6a3a), 1.05);
      lidMesh.rotation.set(0, 0, Math.PI / 2);
      lidMesh.position.z = 0.37;
      lid.add(lidMesh);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.06), toon(0xf0c850));
      lock.position.set(0, 0.5, 0.39);
      g.add(box, band, lid, lock);
      g.position.set(x, y, z);
      g.rotation.y = Math.atan2(START.x - x, START.z - z);
      this.scene.add(g);
      if (this.chestsOpened.has(c.id)) lid.rotation.x = -1.9;
      this.chests.push({ id: c.id, lid, x, z, y });
    }
  }

  private gearName(id: string): string {
    const all: Record<string, { name: string; emoji: string }> = { ...WEAPONS, ...BOWS, ...ARROWS, ...ARMORS, ...ITEMS };
    return all[id] ? `${all[id].emoji} ${all[id].name}` : id;
  }

  private openChest(id: string) {
    const c = this.chests.find((x) => x.id === id)!;
    const def = CHESTS.find((x) => x.id === id)!;
    this.chestsOpened.add(id);
    c.lid.rotation.x = -1.9;
    const got: string[] = [];
    for (const [item, n] of def.loot) {
      if (item in ITEMS) this.give(item as ItemId, n);
      else this.gear[item as GearId] = (this.gear[item as GearId] ?? 0) + n;
      got.push(n > 1 ? `${this.gearName(item)} ×${n}` : this.gearName(item));
      if (item in BOWS && !this.bowId) {
        this.bowId = item as BowId;
        this.rebuildHero();
      }
    }
    this.toast(`🎁 You found ${got.join(" and ")}! Press I to equip it.`, 5000);
    this.save();
  }

  /** Put on a weapon, bow or armor from the bag. */
  private equip(id: GearId) {
    if (!this.gear[id]) return;
    if (id in WEAPONS) {
      this.weapon = id as WeaponId;
      this.bowMode = false;
    } else if (id in BOWS) {
      this.bowId = id as BowId;
      this.bowMode = true;
    } else if (id in ARMORS) this.armor = id as ArmorId;
    else if (id in ARROWS) this.arrowType = id as ArrowId;
    this.rebuildHero();
    this.toast(`✅ Equipped ${this.gearName(id)}`);
  }

  private shootArrow() {
    let type = this.arrowType;
    if (!this.gear[type]) {
      const other = (Object.keys(ARROWS) as ArrowId[]).find((a) => (this.gear[a] ?? 0) > 0);
      if (!other) {
        this.toast("No arrows left! Find more in treasure chests. 🎁");
        return;
      }
      type = this.arrowType = other;
    }
    this.gear[type]!--;
    // Shoot the way the camera faces (tilt the camera to aim up or down),
    // and help aim at a monster that's close to that line.
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const tilt = (0.32 - this.pitch) * 1.1 + 0.04;
    const dir = new THREE.Vector3(fx * Math.cos(tilt), Math.sin(tilt), fz * Math.cos(tilt));
    let best = 0.97;
    for (const m of this.monsters) {
      if (!m.alive || m.dying > 0) continue;
      const to = new THREE.Vector3(m.x - this.pos.x, m.y + (m.kind === "gloomwisp" ? 1.6 : 0.8) - (this.pos.y + 1.35), m.z - this.pos.z);
      const d = to.length();
      if (d > 45 || d < 1) continue;
      to.normalize();
      const flat = (to.x * fx + to.z * fz) / Math.hypot(to.x, to.z);
      if (flat > best) {
        best = flat;
        dir.copy(to);
        dir.y += d * 0.0045;
        dir.normalize();
      }
    }
    this.facing = Math.atan2(dir.x, dir.z);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 5), new THREE.MeshBasicMaterial({ color: ARROWS[type].color }));
    mesh.position.set(this.pos.x + dir.x * 0.8, this.pos.y + 1.35, this.pos.z + dir.z * 0.8);
    this.scene.add(mesh);
    const dmg = BOWS[this.bowId!].damage * (type === "fireArrow" ? 2 : 1) * (this.now < this.strongUntil ? 2 : 1);
    this.arrows.push({ mesh, vel: dir.multiplyScalar(42), type, dmg, life: 2.5 });
  }

  private updateArrows(dt: number) {
    const up = new THREE.Vector3(0, 1, 0);
    this.arrows = this.arrows.filter((a) => {
      a.life -= dt;
      a.vel.y -= 6 * dt;
      a.mesh.position.addScaledVector(a.vel, dt);
      a.mesh.quaternion.setFromUnitVectors(up, a.vel.clone().normalize());
      const p = a.mesh.position;
      let done = a.life <= 0 || p.y < groundY(p.x, p.z);
      if (!done) {
        for (const m of this.monsters) {
          if (!m.alive || m.dying > 0) continue;
          const my = m.y + (m.kind === "gloomwisp" ? 1.6 : m.kind === "ironhorn" ? 1.6 : 0.8);
          const r = m.kind === "ironhorn" ? 2.2 : 1.0;
          if (Math.hypot(p.x - m.x, p.z - m.z) < r && Math.abs(p.y - my) < r + 0.5) {
            m.hp -= a.dmg;
            m.hurtUntil = this.now + 0.3;
            m.windup = 0;
            if (a.type === "iceArrow") {
              m.frozenUntil = this.now + 3;
              this.toast(`❄️ ${MONSTER_INFO[m.kind].name} is frozen!`);
            }
            if (m.hp <= 0) this.defeat(m);
            done = true;
            break;
          }
        }
      }
      if (done) this.scene.remove(a.mesh);
      return !done;
    });
  }

  private get wallOpen() {
    return this.trialsDone.size >= WIND_WALL.pearls;
  }

  private buildWindWall() {
    if (this.wallOpen) return;
    const mat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform float uTime; varying vec2 vUv; void main(){ float s = sin(vUv.x*300.0 + vUv.y*40.0 - uTime*3.0)*0.5+0.5; float a = (0.10 + s*0.18) * (1.0 - smoothstep(0.6, 1.0, vUv.y)); gl_FragColor = vec4(0.75, 0.95, 1.0, a); }",
    });
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(WIND_WALL.r, WIND_WALL.r, 140, 96, 1, true), mat);
    this.wall.position.set(WIND_WALL.x, 40, WIND_WALL.z);
    this.scene.add(this.wall);
  }

  private updateWindWall() {
    if (!this.wall) return;
    if (this.wallOpen) {
      this.scene.remove(this.wall);
      this.wall = undefined;
      this.toast("🌪️ The wind wall fades away! The whole land of Wildwind is open. Go explore!", 7000);
      return;
    }
    (this.wall.material as THREE.ShaderMaterial).uniforms.uTime.value = this.now;
    const dx = this.pos.x - WIND_WALL.x, dz = this.pos.z - WIND_WALL.z;
    const d = Math.hypot(dx, dz);
    const max = WIND_WALL.r - 1.5;
    if (d > max) {
      this.pos.x = WIND_WALL.x + (dx / d) * (max - 0.5);
      this.pos.z = WIND_WALL.z + (dz / d) * (max - 0.5);
      if (this.gliding) this.gliding = false;
      if (performance.now() > this.toastUntil) this.toast(`🌪️ A strong wind pushes you back! Clear ${WIND_WALL.pearls - this.trialsDone.size} more Trial Stone(s) in this meadow to open the wind wall.`, 4000);
    }
  }

  private renderBag(panel: HTMLDivElement) {
    const tabs: Array<[WildGame["bagTab"], string]> = [
      ["weapons", "⚔️ Weapons"], ["bows", "🏹 Bows & Arrows"], ["armor", "🛡️ Armor"], ["meals", "🍲 Meals"], ["materials", "🌿 Materials"], ["key", "🔑 Key Items"],
    ];
    const head = document.createElement("div");
    head.textContent = "🎒 Bag";
    Object.assign(head.style, { fontSize: "26px", fontWeight: "800", marginBottom: "8px" });
    panel.appendChild(head);
    const tabRow = document.createElement("div");
    Object.assign(tabRow.style, { display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "12px" });
    tabs.forEach(([id, label], i) => {
      const b = document.createElement("div");
      b.textContent = `${i + 1} ${label}`;
      const on = this.bagTab === id;
      Object.assign(b.style, { padding: "6px 10px", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", fontSize: "14px", background: on ? "#f4c850" : "rgba(255,255,255,0.12)", color: on ? "#2a2a2a" : "#fff" });
      b.onclick = () => {
        this.bagTab = id;
        this.renderMenu();
      };
      tabRow.appendChild(b);
    });
    panel.appendChild(tabRow);
    const grid = document.createElement("div");
    Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(auto-fill, 84px)", gap: "10px" });
    panel.appendChild(grid);
    const info = document.createElement("div");
    Object.assign(info.style, { marginTop: "12px", minHeight: "42px", fontSize: "15px", opacity: "0.95" });
    panel.appendChild(info);
    const box = (emoji: string, name: string, what: string, count: number | string, equipped: boolean, onClick?: () => void, locked = false) => {
      const b = document.createElement("div");
      b.innerHTML = `<div style="font-size:36px;line-height:46px">${locked ? "❔" : emoji}</div><div style="font-size:11px;line-height:13px;height:26px;overflow:hidden">${locked ? "???" : name}</div>${count !== "" ? `<div style="position:absolute;right:6px;top:4px;font-size:13px;font-weight:bold">${count}</div>` : ""}`;
      Object.assign(b.style, {
        position: "relative", width: "84px", height: "84px", boxSizing: "border-box", borderRadius: "12px", textAlign: "center", padding: "4px",
        background: locked ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.1)", border: equipped ? "3px solid #f4c850" : "3px solid rgba(255,255,255,0.15)",
        cursor: onClick && !locked ? "pointer" : "default", opacity: locked ? "0.55" : "1",
      });
      b.onmouseenter = () => (info.innerHTML = locked ? "Not found yet. Keep exploring!" : `<b>${emoji} ${name}</b>${equipped ? " · <span style='color:#f4c850'>equipped</span>" : ""}<br>${what}`);
      if (onClick && !locked) b.onclick = () => {
        onClick();
        this.renderMenu();
      };
      grid.appendChild(b);
    };
    const have = (id: string) => (this.gear as Record<string, number>)[id] ?? (this.inv as Record<string, number>)[id] ?? 0;
    const t = this.bagTab;
    if (t === "weapons") {
      for (const [id, w] of Object.entries(WEAPONS)) box(w.emoji, w.name, `${w.what} · ⚔️ ${w.damage} damage · click to equip`, "", this.weapon === id, () => this.equip(id as WeaponId), !have(id));
    } else if (t === "bows") {
      for (const [id, b] of Object.entries(BOWS)) box(b.emoji, b.name, `${b.what} · 🏹 ${b.damage} damage · click to equip (X switches sword ⇄ bow)`, "", this.bowId === id, () => this.equip(id as BowId), !have(id));
      for (const [id, a] of Object.entries(ARROWS)) box(a.emoji, a.name, `${a.what} · click to use these (Z also changes arrows)`, `×${have(id)}`, this.arrowType === id, () => this.equip(id as ArrowId), !have(id));
    } else if (t === "armor") {
      for (const [id, a] of Object.entries(ARMORS)) box(a.emoji, a.name, `${a.what} · click to wear`, "", this.armor === id, () => this.equip(id as ArmorId), !have(id));
    } else if (t === "meals" || t === "materials") {
      const ids = (Object.keys(ITEMS) as ItemId[]).filter((id) => (t === "meals") === !!ITEMS[id].eat && (this.inv[id] ?? 0) > 0);
      if (!ids.length) info.textContent = t === "meals" ? "No food yet. Pick apples and cook at campfires!" : "No materials yet. Pick things up with E, and beat monsters!";
      for (const id of ids) box(ITEMS[id].emoji, ITEMS[id].name, ITEMS[id].eat ? `${ITEMS[id].eat} · click to eat` : "Used for cooking", `×${this.inv[id]}`, false, ITEMS[id].eat ? () => this.eat(id) : undefined);
    } else {
      box("🪂", "Windcloak", "Press SPACE in the air to glide. Wren's most trusted friend.", "", false);
      box("🔮", "Wind Pearls", `Win them at Trial Stones. Trade 4 at any Trial Stone for a heart or more stamina. Trials cleared: ${this.trialsDone.size}/${TRIALS.length}`, `×${this.orbs}`, false);
      box("📖", "Kettleford Cookbook", "Every recipe: " + RECIPES.map((r) => ITEMS[r.out].name).join(", "), "", false, undefined, !this.hasCookbook);
      for (const sp of SPIRES) box("🗼", `${sp.name.replace(" Spire", "")} Seal`, `Proof you climbed the ${sp.name}. Fast travel there from the map!`, "", false, undefined, !this.spiresDone.has(sp.id));
      box("🌪️", "Wind Wall Charm", this.wallOpen ? "The wind wall is open. The whole land is yours!" : `Clear ${WIND_WALL.pearls} Trial Stones in the starting meadow to open the wind wall.`, this.wallOpen ? "✓" : `${this.trialsDone.size}/${WIND_WALL.pearls}`, false);
    }
    const foot = document.createElement("div");
    foot.innerHTML = "<small style='opacity:0.75'>Point at a box to read about it · Click to equip or eat · 1-6 change tabs · I, L or Esc to close</small>";
    panel.appendChild(foot);
  }

  // --- Items -------------------------------------------------------------------------

  private give(id: ItemId, n: number) {
    this.inv[id] = (this.inv[id] ?? 0) + n;
  }

  private eat(id: ItemId) {
    if (!this.inv[id]) return;
    const heal = (h: number) => (this.hp = Math.min(this.maxHp, this.hp + h));
    switch (id) {
      case "apple": case "puffcap": heal(1); break;
      case "bakedApple": heal(2); break;
      case "puffcapSkewer": heal(6); break;
      case "meadowStew": heal(10); break;
      case "emberCurry": heal(4); this.warmUntil = this.now + 300; break;
      case "frostmintTea": this.stamina = this.maxStamina; this.exhausted = false; this.quickUntil = this.now + 180; break;
      case "thornCrunch": this.strongUntil = this.now + 180; break;
      case "glowSoup": heal(99); this.warmUntil = this.now + 180; this.strongUntil = this.now + 180; break;
      case "guardianFeast": heal(99); this.warmUntil = this.now + 300; this.strongUntil = this.now + 300; this.quickUntil = this.now + 300; break;
      default: return;
    }
    this.inv[id]!--;
    this.toast(`😋 You ate ${ITEMS[id].emoji} ${ITEMS[id].name}!`);
  }

  // --- Menus -------------------------------------------------------------------------

  private toggleMenu(m: WildGame["menu"]) {
    this.menu = m;
    const panel = this.el.panel;
    panel.style.display = m && m !== "map" ? "block" : "none";
    this.mapCanvas!.style.display = m === "map" ? "block" : "none";
    if (m) document.exitPointerLock?.();
    this.renderMenu();
  }

  private renderMenu() {
    const panel = this.el.panel;
    const m = this.menu;
    const row = (html: string, onClick?: () => void) => {
      const d = document.createElement("div");
      d.innerHTML = html;
      Object.assign(d.style, { padding: "8px 12px", margin: "5px 0", borderRadius: "10px", background: "rgba(255,255,255,0.08)", cursor: onClick ? "pointer" : "default" });
      if (onClick) {
        d.onmouseenter = () => (d.style.background = "rgba(255,255,255,0.18)");
        d.onmouseleave = () => (d.style.background = "rgba(255,255,255,0.08)");
        d.onclick = () => {
          onClick();
          this.renderMenu();
        };
      }
      panel.appendChild(d);
    };
    panel.innerHTML = "";
    const title = (t: string) => {
      const h = document.createElement("div");
      h.textContent = t;
      Object.assign(h.style, { fontSize: "26px", fontWeight: "800", marginBottom: "8px" });
      panel.appendChild(h);
    };
    const have = (id: ItemId) => this.inv[id] ?? 0;
    if (m === "cook") {
      title("🍳 Cooking at the campfire");
      RECIPES.forEach((r, i) => {
        const ok = r.needs.every(([id, n]) => have(id) >= n);
        const needs = r.needs.map(([id, n]) => `${n} ${ITEMS[id].emoji} ${ITEMS[id].name} (${have(id)})`).join(" + ");
        row(`<b style="opacity:${ok ? 1 : 0.5}">${i + 1}. ${ITEMS[r.out].emoji} ${ITEMS[r.out].name}</b> · ${ITEMS[r.out].eat}<br><small style="opacity:0.8">${needs}</small>`, () => this.cook(i));
      });
      row("<small>Press a number or click to cook · Esc to close · Campfires are where you wake up after fainting</small>");
    } else if (m === "items") {
      this.renderBag(panel);
    } else if (m === "orbs") {
      title("🔮 Trade 4 Wind Pearls");
      row(`<b>1. ❤️ One more heart</b> (you have ${this.maxHp / 2})`, () => this.trade("heart"));
      row(`<b>2. 💪 More stamina</b> (+50%)`, () => this.trade("stamina"));
      row(`<small>You have ${this.orbs} Wind Pearls · Esc to close</small>`);
    } else if (m === "pause") {
      title("⏸️ Wildwind");
      row(`<b>Controls</b><br>
        WASD move · Mouse look (click the game first) · or ← → to turn<br>
        SHIFT sprint · SPACE jump, then SPACE in the air to glide<br>
        Walk into cliffs, trees and towers to climb · SPACE while climbing to leap<br>
        Click / F / J attack (sword or bow) · X switch sword ⇄ bow · Z change arrows<br>
        E pick up, open chests, talk, cook, start trials<br>
        I, L or TAB bag (equip gear, eat food) · M map · Mouse wheel zoom · Esc pause`);
      row("<b>▶️ Keep playing</b>", () => this.toggleMenu(""));
      row("<b>🏝️ Back to the game chooser</b>", () => {
        this.save();
        location.search = "";
      });
    }
  }

  private updateMenu() {
    const m = this.menu;
    const digit = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => this.justPressed(`Digit${n}`));
    if (m === "cook" && digit) {
      this.cook(digit - 1);
      this.renderMenu();
    } else if (m === "items" && digit) {
      const tabs = ["weapons", "bows", "armor", "meals", "materials", "key"] as const;
      if (tabs[digit - 1]) {
        this.bagTab = tabs[digit - 1];
        this.renderMenu();
      }
    } else if (m === "orbs" && digit) {
      if (digit === 1) this.trade("heart");
      if (digit === 2) this.trade("stamina");
    } else if (m === "map") this.drawMap();
    if (this.justPressed("KeyE") && m !== "map" && m !== "pause") this.toggleMenu("");
  }

  private cook(i: number) {
    const r = RECIPES[i];
    if (!r) return;
    if (!r.needs.every(([id, n]) => (this.inv[id] ?? 0) >= n)) {
      this.toast(`You need ${r.needs.map(([id, n]) => `${n} ${ITEMS[id].name}`).join(" + ")} for ${ITEMS[r.out].name}.`);
      return;
    }
    for (const [id, n] of r.needs) this.inv[id]! -= n;
    this.give(r.out, 1);
    this.toast(`🍳 Sizzle! You cooked ${ITEMS[r.out].emoji} ${ITEMS[r.out].name}. Eat it from your backpack (I).`);
  }

  private trade(what: "heart" | "stamina") {
    if (this.orbs < 4) return;
    if (what === "heart" && this.maxHp >= 24) return this.toast("You already have the most hearts!");
    if (what === "stamina" && this.maxStamina >= 3) return this.toast("Your stamina is already as big as it gets!");
    this.orbs -= 4;
    if (what === "heart") {
      this.maxHp += 2;
      this.hp = this.maxHp;
      this.toast("❤️ You got one more heart!");
    } else {
      this.maxStamina += 0.5;
      this.stamina = this.maxStamina;
      this.toast("💪 Your stamina wheel got bigger!");
    }
    this.toggleMenu("");
    this.save();
  }

  // --- Map ---------------------------------------------------------------------------

  private revealed(x: number, z: number) {
    if (Math.hypot(x - START.x, z - START.z) < 140) return true;
    return SPIRES.some((s) => this.spiresDone.has(s.id) && Math.hypot(x - s.x, z - s.z) < 260);
  }

  private drawMap() {
    const c = this.mapCanvas!;
    const S = c.width;
    if (!this.mapBase) {
      const base = document.createElement("canvas");
      base.width = base.height = 256;
      const g = base.getContext("2d")!;
      const img = g.createImageData(256, 256);
      for (let j = 0; j < 256; j++)
        for (let i = 0; i < 256; i++) {
          const x = (i / 256) * HALF * 2 - HALF, z = (j / 256) * HALF * 2 - HALF;
          const y = groundY(x, z);
          const reg = regionAt(x, z);
          let col = y < WATER_Y ? [111, 184, 212] : y < 1.6 ? [226, 207, 150] : y > SNOW_Y || (reg === "frost" && y > 22) ? [240, 244, 248] : reg === "ember" ? [200, 168, 90] : reg === "woods" ? [80, 128, 64] : [140, 185, 96];
          const shade = 0.75 + Math.min(0.35, y / 120);
          col = col.map((v) => v * shade);
          if (!this.revealed(x, z)) col = col.map((v) => v * 0.25 + 60);
          const o = (j * 256 + i) * 4;
          img.data[o] = col[0];
          img.data[o + 1] = col[1];
          img.data[o + 2] = col[2];
          img.data[o + 3] = 255;
        }
      g.putImageData(img, 0, 0);
      this.mapBase = base;
    }
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.mapBase, 0, 0, S, S);
    const toMap = (x: number, z: number) => [((x + HALF) / (HALF * 2)) * S, ((z + HALF) / (HALF * 2)) * S];
    const icon = (x: number, z: number, emoji: string, size = 20) => {
      const [mx, my] = toMap(x, z);
      g.font = `${size}px sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(emoji, mx, my);
    };
    for (const s of SPIRES) if (this.revealed(s.x, s.z) || this.spiresDone.has(s.id)) icon(s.x, s.z, this.spiresDone.has(s.id) ? "🗼" : "❔", 22);
    for (const t of TRIALS) if (this.revealed(t.x, t.z)) icon(t.x, t.z, this.trialsDone.has(t.id) ? "✅" : "💠", 18);
    for (const f of CAMPFIRES) if (this.revealed(f.x, f.z)) icon(f.x, f.z, "🔥", 14);
    icon(VILLAGE.x, VILLAGE.z, "🏡", 20);
    icon(OLD_GATE.x, OLD_GATE.z, "⛩️", 14);
    // You.
    const [px, py] = toMap(this.pos.x, this.pos.z);
    g.save();
    g.translate(px, py);
    g.rotate(Math.PI - this.facing);
    g.fillStyle = "#ff4a3a";
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(7, 8);
    g.lineTo(-7, 8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    g.fillStyle = "rgba(20,30,40,0.75)";
    g.fillRect(0, S - 34, S, 34);
    g.fillStyle = "#fff";
    g.font = "bold 15px sans-serif";
    g.textAlign = "center";
    g.fillText("🗺️ M or Esc to close · Click a 🗼 Spire or ✅ cleared Trial to fast travel", S / 2, S - 16);
  }

  private mapClick(e: MouseEvent) {
    const c = this.mapCanvas!;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * HALF * 2 - HALF;
    const z = ((e.clientY - rect.top) / rect.height) * HALF * 2 - HALF;
    const spots = [
      ...SPIRES.filter((s) => this.spiresDone.has(s.id)).map((s) => ({ x: s.x + 6, z: s.z + 6, name: s.name })),
      ...TRIALS.filter((t) => this.trialsDone.has(t.id)).map((t) => ({ x: t.x + 5, z: t.z + 5, name: t.name })),
    ];
    let best: (typeof spots)[number] | undefined;
    let bd = 25;
    for (const s of spots) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (!best) return;
    if (this.trial) this.failTrial("You fast traveled away.");
    this.pos.set(best.x, 0, best.z);
    this.pos.y = this.surfaceAt(best.x, best.z, 0);
    this.vy = 0;
    this.onGround = true;
    this.toggleMenu("");
    this.toast(`✨ Fast traveled to ${best.name}!`);
  }

  // --- Lighting, sky and camera ------------------------------------------------------

  private nightAmount() {
    const sunH = Math.sin((this.time - 0.25) * Math.PI * 2 + Math.PI / 2);
    return clamp(1 - (sunH + 0.15) / 0.45, 0, 1);
  }

  private updateLighting(dt: number) {
    const night = this.nightAmount();
    const a = (this.time - 0.25) * Math.PI * 2;
    const sunDir = new THREE.Vector3(Math.sin(a) * 0.7, Math.cos(a), -0.55).normalize();
    if (sunDir.y < 0.05) sunDir.y = 0.05;
    this.skyUniforms.sd.value.copy(sunDir);
    const nightTop = new THREE.Color(0x0a1030), nightHor = new THREE.Color(0x2a3458);
    const hor = new THREE.Color(0xd3e6e8).lerp(nightHor, night);
    this.skyUniforms.top.value.set(0x3f86c8).lerp(nightTop, night);
    this.skyUniforms.mid.value.set(0x8cc1e2).lerp(nightTop, night * 0.9);
    this.skyUniforms.hor.value.copy(hor);
    this.skyUniforms.warm.value.set(0xfff1cf).lerp(hor, night);
    (this.scene.fog as THREE.Fog).color.copy(hor);
    this.sun.intensity = 1.7 * (1 - night) + 0.25;
    this.sun.color.set(0xfff1d2).lerp(new THREE.Color(0x9fb4ff), night);
    this.hemi.intensity = 0.9 - night * 0.55;
    this.sun.position.copy(this.pos).addScaledVector(sunDir, 150);
    this.sun.target.position.copy(this.pos);
    this.sky.position.copy(this.camera.position);
    for (const c of this.clouds) {
      c.position.x += dt * 2.5;
      if (c.position.x > 750) c.position.x = -750;
    }
  }

  private updateCamera(dt: number) {
    this.yaw -= this.mouseDX * 0.0028;
    this.pitch = clamp(this.pitch + this.mouseDY * 0.0022, -0.35, 1.25);
    const target = new THREE.Vector3(this.pos.x, this.pos.y + 1.7, this.pos.z);
    const cp = Math.cos(this.pitch);
    const want = new THREE.Vector3(
      target.x + Math.sin(this.yaw) * cp * this.dist,
      target.y + Math.sin(this.pitch) * this.dist,
      target.z + Math.cos(this.yaw) * cp * this.dist,
    );
    const floor = groundY(want.x, want.z) + 0.6;
    if (want.y < floor) want.y = floor;
    if (want.y < WATER_Y + 0.4 && groundY(want.x, want.z) < WATER_Y) want.y = WATER_Y + 0.4;
    if (this.camPos.lengthSq() === 0) this.camPos.copy(want);
    this.camPos.lerp(want, 1 - Math.exp(-dt * 14));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(target);
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // --- HUD ---------------------------------------------------------------------------

  private buildHud() {
    const make = (name: string, style: Partial<CSSStyleDeclaration>) => {
      const d = document.createElement("div");
      Object.assign(d.style, { position: "fixed", pointerEvents: "none", fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", textShadow: "0 2px 3px rgba(0,0,0,0.6)", zIndex: "10" }, style);
      document.body.appendChild(d);
      this.el[name] = d;
      return d;
    };
    make("hearts", { left: "18px", top: "14px", fontSize: "26px", letterSpacing: "1px", maxWidth: "340px" });
    make("buffs", { left: "18px", top: "52px", fontSize: "17px" });
    make("compass", { left: "50%", top: "12px", transform: "translateX(-50%)", width: "460px", height: "30px", background: "rgba(20,30,40,0.45)", borderRadius: "15px", overflow: "hidden", fontSize: "15px", fontWeight: "bold" });
    make("stamina", { left: "calc(50% + 70px)", top: "calc(50% - 80px)", width: "44px", height: "44px", borderRadius: "50%", display: "none" });
    make("prompt", { left: "50%", bottom: "70px", transform: "translateX(-50%)", fontSize: "20px", fontWeight: "bold", background: "rgba(20,30,40,0.55)", padding: "8px 18px", borderRadius: "12px", display: "none" });
    make("toast", { left: "50%", bottom: "120px", transform: "translateX(-50%)", fontSize: "18px", background: "rgba(20,30,40,0.7)", padding: "10px 18px", borderRadius: "12px", maxWidth: "640px", textAlign: "center", display: "none" });
    make("region", { left: "50%", top: "22%", transform: "translateX(-50%)", fontSize: "44px", fontWeight: "900", opacity: "0", transition: "opacity 1s", letterSpacing: "2px" });
    make("info", { right: "18px", bottom: "14px", fontSize: "15px", textAlign: "right" });
    make("trial", { left: "50%", top: "52px", transform: "translateX(-50%)", fontSize: "18px", fontWeight: "bold", background: "rgba(30,90,90,0.65)", padding: "6px 16px", borderRadius: "12px", display: "none" });
    make("hint", { left: "50%", top: "50%", transform: "translate(-50%, 60px)", fontSize: "16px", background: "rgba(20,30,40,0.55)", padding: "6px 14px", borderRadius: "10px" }).textContent = "🖱️ Click to look around with the mouse · Click or F to swing your sword · Esc for help";
    const panel = make("panel", { left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: "min(620px, 92vw)", maxHeight: "82vh", overflowY: "auto", background: "rgba(24,36,44,0.92)", borderRadius: "18px", padding: "18px 22px", fontSize: "16px", display: "none", pointerEvents: "auto", zIndex: "20", boxShadow: "0 8px 30px rgba(0,0,0,0.4)" });
    panel.style.textShadow = "none";
    const map = document.createElement("canvas");
    map.width = map.height = 620;
    Object.assign(map.style, { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: "min(620px, 90vmin)", height: "min(620px, 90vmin)", borderRadius: "16px", border: "4px solid #f4ead8", display: "none", zIndex: "20", cursor: "pointer", boxShadow: "0 8px 30px rgba(0,0,0,0.4)" });
    map.addEventListener("click", (e) => this.mapClick(e));
    document.body.appendChild(map);
    this.mapCanvas = map;
  }

  private toast(text: string, ms = 3200) {
    this.el.toast.textContent = text;
    this.el.toast.style.display = "block";
    this.toastUntil = performance.now() + ms;
  }

  private updateHud() {
    if (performance.now() > this.toastUntil) this.el.toast.style.display = "none";
    // Hearts.
    let h = "";
    for (let i = 0; i < this.maxHp / 2; i++) {
      const v = this.hp - i * 2;
      h += v >= 2 ? "❤️" : v === 1 ? "💔" : "🖤";
    }
    this.el.hearts.textContent = h;
    const buffs: string[] = [];
    if (this.now < this.warmUntil) buffs.push(`🔥 Warm ${Math.ceil(this.warmUntil - this.now)}s`);
    if (this.now < this.strongUntil) buffs.push(`💪 Strong ${Math.ceil(this.strongUntil - this.now)}s`);
    if (this.now < this.quickUntil) buffs.push(`⚡ Quick stamina ${Math.ceil(this.quickUntil - this.now)}s`);
    if (this.coldTick > 0) buffs.push("🥶 Freezing!");
    this.el.buffs.textContent = buffs.join("  ");
    // Stamina wheel.
    const st = this.el.stamina;
    const show = this.stamina < this.maxStamina - 0.001;
    st.style.display = show && !this.menu ? "block" : "none";
    if (show) {
      const full = Math.min(1, this.stamina);
      const extra = Math.max(0, this.stamina - 1) / Math.max(0.01, this.maxStamina - 1);
      const color = this.exhausted ? "#ff5a4a" : "#7ae05a";
      st.style.background = `radial-gradient(circle, rgba(20,30,26,0.7) 52%, transparent 54%), conic-gradient(${color} ${full * 360}deg, rgba(255,255,255,0.18) 0)`;
      st.style.boxShadow = this.maxStamina > 1 ? `0 0 0 4px rgba(0,0,0,0.25), 0 0 0 ${4 + Math.round(extra * 4)}px rgba(170,255,120,0.5)` : "0 0 0 3px rgba(0,0,0,0.25)";
    }
    // Compass with markers.
    const c = this.el.compass;
    const W = 460;
    const marks: Array<[number, string]> = [];
    const heading = -this.yaw; // direction the camera faces, 0 = north
    const addMark = (angle: number, label: string) => {
      const d = angleDiff(angle, heading);
      if (Math.abs(d) < 1.3) marks.push([W / 2 + (d / 1.3) * (W / 2), label]);
    };
    addMark(0, "N");
    addMark(Math.PI / 2, "E");
    addMark(Math.PI, "S");
    addMark(-Math.PI / 2, "W");
    const dirTo = (x: number, z: number) => Math.atan2(x - this.pos.x, -(z - this.pos.z));
    for (const s of SPIRES) if (!this.spiresDone.has(s.id)) addMark(dirTo(s.x, s.z), "🗼");
    for (const t of TRIALS) if (!this.trialsDone.has(t.id) && Math.hypot(t.x - this.pos.x, t.z - this.pos.z) < 220) addMark(dirTo(t.x, t.z), "💠");
    c.innerHTML = marks.map(([x, l]) => `<span style="position:absolute;left:${x}px;top:5px;transform:translateX(-50%)">${l}</span>`).join("");
    // Trial timer.
    const tr = this.trial;
    this.el.trial.style.display = tr ? "block" : "none";
    if (tr) {
      const left = Math.ceil(tr.until - this.now);
      const extra = tr.stone.kind === "rings" ? ` · Rings ${tr.next}/5` : tr.stone.kind === "battle" ? ` · Monsters left ${this.monsters.filter((m) => m.trial === tr.stone.id && m.alive && m.dying <= 0).length}` : "";
      this.el.trial.textContent = `💠 ${tr.stone.name} · ${left}s${extra}`;
    }
    // Info corner.
    const hour = Math.floor(((this.time * 24 + 6) % 24));
    const icon = this.nightAmount() > 0.5 ? "🌙" : "☀️";
    const hand = this.bowMode && this.bowId ? `🏹 ${BOWS[this.bowId].name} · ${ARROWS[this.arrowType].emoji} ${ARROWS[this.arrowType].name} ×${this.gear[this.arrowType] ?? 0}` : `🗡️ ${WEAPONS[this.weapon].name}`;
    this.el.info.innerHTML = `${hand}<br>${icon} ${hour}:00 · 🔮 ${this.orbs} Wind Pearls<br><small>Click/F attack · X sword/bow · I bag · M map · Esc help</small>`;
  }

  // --- Saving --------------------------------------------------------------------------

  private save() {
    const s: Save = {
      x: this.pos.x, z: this.pos.z, hp: Math.max(1, this.hp), maxHp: this.maxHp, maxStamina: this.maxStamina, inv: this.inv,
      orbs: this.orbs, trials: [...this.trialsDone], spires: [...this.spiresDone], time: this.time, fire: this.respawnFire,
      gear: this.gear, weapon: this.weapon, bow: this.bowId, armor: this.armor, arrowType: this.arrowType, chests: [...this.chestsOpened], cookbook: this.hasCookbook,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    } catch {
      /* storage full or blocked */
    }
  }

  private load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw) as Save;
      this.pos.set(s.x, 0, s.z);
      this.maxHp = s.maxHp ?? 6;
      this.hp = clamp(s.hp ?? this.maxHp, 1, this.maxHp);
      this.maxStamina = s.maxStamina ?? 1;
      this.stamina = this.maxStamina;
      this.inv = s.inv ?? {};
      this.orbs = s.orbs ?? 0;
      this.trialsDone = new Set(s.trials ?? []);
      this.spiresDone = new Set(s.spires ?? []);
      this.time = s.time ?? 0.3;
      this.respawnFire = s.fire ?? this.respawnFire;
      this.gear = s.gear ?? this.gear;
      this.weapon = s.weapon ?? this.weapon;
      this.bowId = s.bow;
      this.armor = s.armor ?? this.armor;
      this.arrowType = s.arrowType ?? this.arrowType;
      this.chestsOpened = new Set(s.chests ?? []);
      this.hasCookbook = !!s.cookbook;
      for (const id of this.trialsDone) {
        const glow = this.world.trialGlows.get(id);
        if (glow) (glow.material as THREE.MeshBasicMaterial).color.set(0xffe080);
      }
    } catch {
      /* a broken save: start fresh */
    }
  }
}
