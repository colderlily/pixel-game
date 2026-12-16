import * as THREE from "three";
import { Input, SLOT_KEYS } from "../core/input";
import { Registry } from "../core/registry";
import { clamp, distance, randomBetween, randomFloat, Rng } from "../core/rng";
import { changeCoins, getCoins } from "../economy";
import {
  addBonusMaxHp,
  advanceClock,
  BUILDING_COUNT,
  canSleepNow,
  claimChest,
  formatClock,
  getClock,
  getElderQuest,
  getMaxHp,
  getNightAmount,
  getSideQuest,
  isChestClaimed,
  markElderQuestCompleted,
  markElderQuestGiven,
  markSideQuestCompleted,
  markSideQuestGiven,
  QUEST_KILL_TARGET,
  sleepUntilMorning,
  treasureFound,
  type SideQuestId,
} from "../gameState";
import {
  initHud,
  resetTransientHudLines,
  setHudLine,
  setHudLineVisible,
  setInventoryModalHandlers,
  setInventorySelectHandler,
  updateHud,
  updateInventoryBar,
  updateInventoryModal,
  type HudLineOptions,
  type InventoryModalPage,
} from "../hud";
import {
  addInventoryItem,
  getItemLabel,
  INVENTORY_ITEMS,
  isHandEquipment,
  readInventory,
  removeInventoryItem,
  swapEquippedItem,
  type Inventory,
  type InventoryItemId,
} from "../inventory";
import { boxMesh } from "../render/voxel";
import { loadSavedGame, saveGame } from "../saveGame";
import { playChestOpen, playDoorOpen, playHeal, playQuestComplete, playSwing } from "../sound";
import {
  bonfirePosition,
  buildBonfire,
  buildRock,
  buildWorld,
  type Door,
  type LightSource,
  type RockResource,
  type WorldObjects,
} from "../world/buildWorld";
import {
  CRAFTING_TABLE,
  DEFAULT_SPAWN,
  isBridgeTile,
  isPondWater,
  isWaterTile,
  MAIN_OFFSET,
  MAP_VERSION,
  NPCS,
  POND,
  POND_CENTER,
  SAVE_SCALE,
  WORLD_COLS,
  WORLD_ROWS,
} from "../world/layout";
import { drawMinimap } from "./minimap";
import { Collision } from "./collision";
import { Enemy, type EnemyKind } from "./Enemy";
import { buildInterior, type InteriorRoom } from "./Interior";
import { Npc } from "./Npc";
import { Player } from "./Player";

const SWORD_REACH = 0.65;
const SWORD_RANGE = 0.95;
const ENEMY_TOUCH = 0.8;
const HEART_DROP_CHANCE = 0.35;
const LIGHT_POOL = 8;

// The sun's shadow box is moved in whole shadow-map pixels, so shadows stay
// still instead of shimmering as the player walks.
const SHADOW_SIZE = 30;
const SHADOW_MAP = 2048;
const SUN_OFFSET = new THREE.Vector3(-21, 32, 28);
const SUN_DIR = SUN_OFFSET.clone().normalize();
const SUN_RIGHT = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIR).normalize();
const SUN_UP = new THREE.Vector3().crossVectors(SUN_DIR, SUN_RIGHT);

// Same sky and light values as the rotatable 3D map page.
const DAY = { sky: new THREE.Color(0x9fd3e6), sun: 2.6, hemi: 1.1, exposure: 1.05 };
const NIGHT = { sky: new THREE.Color(0x101a33), sun: 0.35, hemi: 0.28, exposure: 1.2 };

const PROMPT: HudLineOptions = { x: 400, y: 540, originX: 0.5, originY: 0.5, fontSize: 12, color: "#fffbe3", background: "#263b32", padding: 6 };
const DIALOGUE: HudLineOptions = { x: 400, y: 572, originX: 0.5, originY: 0.5, fontSize: 12, color: "#ffffff", background: "#1d2924", padding: 8, maxWidth: 620, align: "center" };
const TOAST: HudLineOptions = { x: 400, y: 505, originX: 0.5, originY: 0.5, fontSize: 11, color: "#fff2b3", background: "#1d2924", padding: 5 };

const SIDE_QUESTS: Record<SideQuestId, { item: "fish" | "wood"; needed: number; reward: number; completed: string; given: string; waiting: (n: number) => string }> = {
  islandFish: {
    item: "fish", needed: 2, reward: 12,
    completed: "Thank you for the fish! The island pantry is full again.",
    given: "Could you bring me 2 fish for the island pantry? I'll pay you 12 coins.",
    waiting: (n) => `The pantry still needs fish. You have ${n} of 2.`,
  },
  lighthouseWood: {
    item: "wood", needed: 4, reward: 10,
    completed: "The lighthouse is shining bright again. Thanks for the timber!",
    given: "The lighthouse needs repairs. Bring me 4 wood and I'll pay you 10 coins.",
    waiting: (n) => `The lighthouse still needs timber. You have ${n} of 4 wood.`,
  },
  meadowWood: {
    item: "wood", needed: 3, reward: 8,
    completed: "The meadow trail is clear now. Thanks for bringing the wood!",
    given: "Help me clear the meadow trail. Bring me 3 wood and I'll pay you 8 coins.",
    waiting: (n) => `The trail still needs wood. You have ${n} of 3.`,
  },
};

interface Pickup {
  kind: "heart" | "coin" | "wood";
  mesh: THREE.Object3D;
  x: number;
  z: number;
  amount: number;
  born: number;
}

interface FlyingRock {
  mesh: THREE.Object3D;
  pos: { x: number; z: number };
  vx: number;
  vz: number;
  until: number;
}

interface FloatText {
  el: HTMLDivElement;
  world: THREE.Vector3;
  born: number;
  life: number;
}

interface InteriorState {
  room: InteriorRoom;
  scene: THREE.Scene;
  door: Door;
  houseId: string;
  buildingId: number;
  chestOpen: boolean;
  chestClaimed: boolean;
  storage: Inventory;
  loot: InventoryItemId[];
  lootCoins: number;
}

function readClaimedChests(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
}

function readStorageMap(value: unknown): Record<string, Inventory> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const storage: Record<string, Inventory> = {};
  for (const [id, items] of Object.entries(value)) storage[id] = readInventory(items);
  return storage;
}

export class Game {
  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180);
  private input: Input;
  private registry = new Registry();
  private clock = new THREE.Clock();
  private now = 0;

  // Overworld
  private worldScene = new THREE.Scene();
  private worldGroup = new THREE.Group();
  private collision: Collision;
  private world!: WorldObjects;
  private npcs: Npc[] = [];
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private flyingRocks: FlyingRock[] = [];
  private flames: THREE.Mesh[] = [];
  private clouds: THREE.Group[] = [];
  private fishBubbles: THREE.Mesh[] = [];
  private fishSpot?: { x: number; z: number };
  private fishBubblesUntil = 0;
  private nextFishBubblesAt = 0;
  private nextFishAt = 0;

  // Lighting
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private lightPool: THREE.PointLight[] = [];
  private playerLight!: THREE.PointLight;

  // Player and state
  private player: Player;
  private area: "world" | "interior" = "world";
  private interior?: InteriorState;
  private kills = 0;
  private selectedItemIndex = 1;
  private inventoryOpen = false;
  private inventoryPage: InventoryModalPage = "equipment";
  private saveStatus = "No saved game yet.";
  private message = "";
  private messageUntil = 0;
  private dialogueUntil = 0;
  private toastUntil = 0;
  private busy = false;
  private zoom = 1;
  private camTarget = new THREE.Vector3();

  // Frame-rate watch: if the first few seconds run slowly, draw less detail.
  private perfTime = 0;
  private perfFrames = 0;
  private lowQuality = false;

  // DOM overlays
  private fade: HTMLDivElement;
  private floatLayer: HTMLDivElement;
  private floats: FloatText[] = [];
  private minimap: HTMLCanvasElement;
  private bigMap: HTMLCanvasElement;
  private minimapMarker: HTMLDivElement;
  private minimapWrap: HTMLDivElement;
  private mapMode: "small" | "big" | "hidden" = "small";

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = DAY.exposure;
    host.appendChild(this.renderer.domElement);
    this.input = new Input(this.renderer.domElement);
    initHud(this.renderer.domElement);

    this.fade = document.createElement("div");
    Object.assign(this.fade.style, { position: "fixed", inset: "0", background: "#000", opacity: "1", pointerEvents: "none", transition: "opacity 250ms", zIndex: "99999" });
    document.body.appendChild(this.fade);
    this.floatLayer = document.createElement("div");
    Object.assign(this.floatLayer.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "99998", fontFamily: "monospace" });
    document.body.appendChild(this.floatLayer);

    // Load the save before building anything that depends on it.
    const saved = loadSavedGame(this.registry);
    this.saveStatus = saved.status;
    const savedIndex = this.registry.get("selectedItemIndex");
    this.selectedItemIndex = typeof savedIndex === "number" ? savedIndex : 1;
    this.registry.set("selectedItemIndex", this.selectedItemIndex);
    this.grantStarterItems();

    this.collision = new Collision({ minX: 0, minZ: 0, maxX: WORLD_COLS, maxZ: WORLD_ROWS }, (x, z) => {
      const tx = Math.floor(x);
      const tz = Math.floor(z);
      return isWaterTile(tx, tz) || isPondWater(tx, tz);
    });
    this.buildOverworld();

    this.player = new Player(getMaxHp(), saved.player && saved.player.hp > 0 ? saved.player.hp : undefined);
    this.kills = saved.player?.kills ?? 0;
    let spawnX = DEFAULT_SPAWN.x;
    let spawnZ = DEFAULT_SPAWN.y;
    if (saved.player) {
      spawnX = saved.player.x / SAVE_SCALE;
      spawnZ = saved.player.y / SAVE_SCALE;
      // Saves from before the island map: Greenmeadow has moved to the middle.
      if (saved.mapVersion !== MAP_VERSION) {
        spawnX += MAIN_OFFSET.x;
        spawnZ += MAIN_OFFSET.y;
      }
      if (isWaterTile(Math.floor(spawnX), Math.floor(spawnZ)) || this.collision.hits(spawnX, spawnZ, 0.3)) {
        spawnX = DEFAULT_SPAWN.x;
        spawnZ = DEFAULT_SPAWN.y;
      }
    }
    this.player.setPosition(spawnX, spawnZ);
    this.worldScene.add(this.player.rig.root);
    this.applyEquipment();

    setInventorySelectHandler((index) => this.selectInventoryItem(index));
    setInventoryModalHandlers(
      () => this.saveCurrentGame(),
      () => this.closeInventory(),
    );
    this.refreshInventoryModal(false);

    this.minimap = drawMinimap(false);
    this.bigMap = drawMinimap(true);
    this.minimapWrap = document.createElement("div");
    Object.assign(this.minimapWrap.style, { position: "fixed", zIndex: "99997", border: "2px solid #263b32", borderRadius: "6px", overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,.4)", lineHeight: "0" });
    for (const canvas of [this.minimap, this.bigMap]) {
      Object.assign(canvas.style, { width: "100%", height: "100%", imageRendering: "pixelated", opacity: "0.95" });
      this.minimapWrap.appendChild(canvas);
    }
    this.minimapMarker = document.createElement("div");
    Object.assign(this.minimapMarker.style, { position: "absolute", width: "6px", height: "6px", marginLeft: "-3px", marginTop: "-3px", background: "#ff4d4d", border: "1px solid #fff", borderRadius: "50%" });
    this.minimapWrap.appendChild(this.minimapMarker);
    document.body.appendChild(this.minimapWrap);
    this.setMapMode("small");

    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.snapCamera();
    requestAnimationFrame(() => (this.fade.style.opacity = "0"));
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // --- Setup --------------------------------------------------------------------

  /** M cycles: small corner map, big world map with names, then hidden. */
  private setMapMode(mode: "small" | "big" | "hidden") {
    this.mapMode = mode;
    const wrap = this.minimapWrap.style;
    wrap.display = mode === "hidden" ? "none" : "block";
    const big = mode === "big";
    const size = big ? `${Math.min(window.innerWidth, window.innerHeight) * 0.8}px` : "190px";
    Object.assign(wrap, big
      ? { right: "auto", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: size, height: size }
      : { right: "10px", top: "40px", left: "auto", transform: "none", width: size, height: size });
    this.minimap.style.display = big ? "none" : "block";
    this.bigMap.style.display = big ? "block" : "none";
    Object.assign(this.minimapMarker.style, big
      ? { width: "10px", height: "10px", marginLeft: "-5px", marginTop: "-5px" }
      : { width: "6px", height: "6px", marginLeft: "-3px", marginTop: "-3px" });
  }

  private grantStarterItems() {
    const r = this.registry;
    let inventory = readInventory(r.get("inventory"));
    if (r.get("starterToolsGranted") !== true) {
      inventory = addInventoryItem(addInventoryItem(inventory, "axe"), "fishingRod");
      r.set("starterToolsGranted", true);
    }
    if (r.get("starterSwordGranted") !== true) {
      inventory = addInventoryItem(inventory, "sword");
      r.set("starterSwordGranted", true);
    }
    if (r.get("starterShieldGranted") !== true) {
      if (inventory.shield === 0) inventory = addInventoryItem(inventory, "shield");
      r.set("starterShieldGranted", true);
    }
    if (r.get("equipmentInventoryMigrated") !== true) {
      const selected = INVENTORY_ITEMS[this.selectedItemIndex].id;
      if (isHandEquipment(selected) && inventory[selected] > 0) inventory = removeInventoryItem(inventory, selected);
      if (r.get("armorEquipped") === true && inventory.armor > 0) inventory = removeInventoryItem(inventory, "armor");
      r.set("equipmentInventoryMigrated", true);
    }
    r.set("inventory", inventory);
  }

  private applyEquipment() {
    const inventory = this.inventory;
    const selected = INVENTORY_ITEMS[this.selectedItemIndex].id;
    this.player.setHeldItem(selected);
    const armor = this.registry.get("armorEquipped") === true;
    this.player.setWearingArmor(armor);
    this.registry.set("armorEquipped", armor);
    const shield = this.registry.get("shieldRaised") === true && (inventory.shield > 0 || selected === "shield");
    this.player.setShieldRaised(shield);
    this.registry.set("shieldRaised", shield);
  }

  private addSkyLights(scene: THREE.Scene, shadowSize: number) {
    const hemi = new THREE.HemisphereLight(0xcfeaff, 0x5a7a3a, DAY.hemi);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d0, DAY.sun);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    Object.assign(sun.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 120 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    return { hemi, sun };
  }

  private buildOverworld() {
    const scene = this.worldScene;
    scene.background = DAY.sky.clone();
    scene.fog = new THREE.Fog(DAY.sky.clone(), 60, 140);
    scene.add(this.worldGroup);
    this.world = buildWorld(this.worldGroup, this.collision);
    const { hemi, sun } = this.addSkyLights(scene, SHADOW_SIZE);
    this.hemi = hemi;
    this.sun = sun;
    for (let i = 0; i < LIGHT_POOL; i++) {
      const light = new THREE.PointLight(0xffb060, 0, 8, 1.6);
      scene.add(light);
      this.lightPool.push(light);
    }
    this.playerLight = new THREE.PointLight(0xffe0b0, 0, 7, 1.4);
    scene.add(this.playerLight);

    // Drifting clouds like on the map page
    const rng = new Rng("clouds");
    for (let i = 0; i < 26; i++) {
      const cloud = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const puff = boxMesh(rng.float(2, 4.5), rng.float(0.8, 1.4), rng.float(1.6, 3), 0xffffff, rng.float(-2, 2), rng.float(0, 0.6), rng.float(-1, 1));
        puff.castShadow = true;
        puff.receiveShadow = false;
        cloud.add(puff);
      }
      cloud.position.set(rng.float(0, WORLD_COLS), rng.float(14, 18), rng.float(0, WORLD_ROWS));
      cloud.userData.speed = rng.float(0.4, 0.9);
      this.clouds.push(cloud);
      scene.add(cloud);
    }

    for (let i = 0; i < this.inventory.bonfire; i++) this.addBonfire(i);
    for (const def of NPCS) this.npcs.push(new Npc(def, this.worldGroup, 0, (npc) => this.floatText("Caught one!", npc.pos.x, 2.1, npc.pos.z, "#fff6c8", 600)));
    this.spawnEnemies();
    this.nextFishBubblesAt = randomBetween(2500, 4500);
  }

  private addBonfire(index: number) {
    const { x, z } = bonfirePosition(index);
    this.flames.push(...buildBonfire(this.world.bonfireGroup, x, z));
    this.world.lights.push({ x, y: 1, z, color: 0xff9a40, intensity: 14, range: 9, flicker: true });
    this.collision.add(x, z, 0.8, 0.8);
  }

  private spawnEnemies() {
    for (const enemy of this.enemies) this.worldGroup.remove(enemy.root);
    this.enemies = [];
    const rng = new Rng("enemy-seed");
    const kinds: EnemyKind[] = ["slime", "crab", "mushroom"];
    for (let i = 0; i < 34; i++) {
      let tx = 0;
      let tz = 0;
      for (let attempt = 0; attempt < 100; attempt++) {
        tx = rng.between(4, WORLD_COLS - 4);
        tz = rng.between(4, WORLD_ROWS - 4);
        if (!isWaterTile(tx, tz) && !isBridgeTile(tx, tz) && !this.collision.hits(tx + 0.5, tz + 0.5, 0.3)) break;
      }
      const enemy = new Enemy(tx + 0.5, tz + 0.5, rng.pick(kinds));
      this.enemies.push(enemy);
      this.worldGroup.add(enemy.root);
    }
  }

  // --- Helpers ------------------------------------------------------------------

  private get inventory(): Inventory {
    return readInventory(this.registry.get("inventory"));
  }

  private set inventory(value: Inventory) {
    this.registry.set("inventory", value);
  }

  private get selectedItem(): InventoryItemId {
    return INVENTORY_ITEMS[this.selectedItemIndex].id;
  }

  private get scene(): THREE.Scene {
    return this.area === "interior" && this.interior ? this.interior.scene : this.worldScene;
  }

  private get activeCollision(): Collision {
    return this.area === "interior" && this.interior ? this.interior.room.collision : this.collision;
  }

  private setMessage(text: string, ms = 2200) {
    this.message = text;
    this.messageUntil = this.now + ms;
  }

  private get showingMessage() {
    return this.now < this.messageUntil;
  }

  private say(text: string, ms = 4200) {
    setHudLine("dialogue", text, DIALOGUE);
    this.dialogueUntil = this.now + ms;
  }

  private toast(text: string, ms = 1800, color = "#fff2b3") {
    setHudLine("toast", text, { ...TOAST, color });
    this.toastUntil = this.now + ms;
  }

  private floatText(text: string, x: number, y: number, z: number, color: string, delay = 0) {
    const el = document.createElement("div");
    el.textContent = text;
    Object.assign(el.style, { position: "absolute", transform: "translate(-50%,-50%)", color, fontSize: "14px", fontWeight: "bold", textShadow: "0 0 3px #202018, 1px 1px 0 #202018", whiteSpace: "nowrap", opacity: "0" });
    this.floatLayer.appendChild(el);
    this.floats.push({ el, world: new THREE.Vector3(x, y, z), born: this.now + delay, life: 1500 });
  }

  private resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private pickGround = (ndc: { x: number; y: number }) => {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), this.camera);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? { x: hit.x, z: hit.z } : null;
  };

  // --- Main loop ----------------------------------------------------------------

  /** After about three seconds, switch to a lighter look if the game runs under ~40 fps. */
  private watchFrameRate(rawDt: number) {
    if (this.lowQuality || this.perfTime > 3) return;
    this.perfTime += rawDt;
    this.perfFrames++;
    if (this.perfTime <= 3 || this.perfFrames / this.perfTime >= 40) return;
    this.lowQuality = true;
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.resize();
  }

  private frame() {
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    this.watchFrameRate(rawDt);
    this.now += dt * 1000;
    const input = this.input;

    if (input.wheel) this.zoom = clamp(this.zoom + input.wheel * 0.1, 0.45, 2.2);
    if (input.justPressed("KeyM")) this.setMapMode(this.mapMode === "small" ? "big" : this.mapMode === "big" ? "hidden" : "small");

    if (!this.busy && !this.updateInventoryScreen()) this.update(dt);
    else this.player.clearAttackRequest();

    this.updateLighting();
    this.updateCamera(dt);
    this.updateOverlays();
    this.renderer.render(this.scene, this.camera);
    input.endFrame();
  }

  private update(dt: number) {
    const now = this.now;
    const input = this.input;
    advanceClock(dt * 1000);

    const { attacking } = this.player.update(dt, now, input, this.activeCollision, this.pickGround);
    SLOT_KEYS.forEach((code, index) => {
      if (input.justPressed(code)) this.selectInventoryItem(index);
    });
    if (input.justPressed("KeyC")) this.toggleShield();

    if (this.area === "world") this.updateWorld(dt, attacking);
    else this.updateInterior(attacking);

    if (this.player.isDead && input.justPressed("KeyR")) this.retry();

    const night = getNightAmount();
    updateHud({ hp: this.player.hp, maxHp: this.player.maxHp, kills: this.kills, coins: getCoins(this.registry.get("coins")), clock: formatClock(), night: night >= 0.5 });
    updateInventoryBar(this.selectedItemIndex);
    setHudLine("treasure", `Treasure: ${treasureFound()}/${BUILDING_COUNT}`, { x: 6, y: 30, fontSize: 10, color: "#fff2b3" });
    setHudLine(
      "hint",
      this.player.isDead
        ? "You died... Press R to retry"
        : "WASD/click move · 1-0/- select · SPACE use · E interact · C shield · P inventory · M map · wheel zoom",
      { x: 6, y: 42, fontSize: 8, color: this.player.isDead ? "#ff6666" : "#cccccc" },
    );
    if (now > this.dialogueUntil) setHudLineVisible("dialogue", false);
    if (now > this.toastUntil) setHudLineVisible("toast", false);
  }

  private updateWorld(dt: number, attacking: boolean) {
    const now = this.now;
    const p = this.player;

    for (const enemy of this.enemies) {
      enemy.update(dt, now, p.isDead ? -999 : p.pos.x, p.isDead ? -999 : p.pos.z, this.collision);
      if (enemy.dead || p.isDead || p.isInvulnerable(now)) continue;
      if (distance(p.pos.x, p.pos.z, enemy.pos.x, enemy.pos.z) < ENEMY_TOUCH) {
        if (p.isShieldRaised) {
          if (p.blockDamage(enemy.pos.x, enemy.pos.z, now)) this.setMessage("You blocked the hit with your shield!");
        } else {
          p.takeDamage(0.5, enemy.pos.x, enemy.pos.z, now);
        }
      }
    }
    this.enemies = this.enemies.filter((enemy) => {
      if (!enemy.gone) return true;
      this.worldGroup.remove(enemy.root);
      return false;
    });

    if (attacking && !p.isDead) {
      const item = this.selectedItem;
      if (item === "food") this.eatFood();
      else if (item === "sword") this.swingSword();
      else if (item === "axe") this.chopTree();
      else if (item === "rock") this.throwRock();
      else if (item === "fishingRod" || item === "bow" || item === "shield") p.swing(now);
    }

    for (const npc of this.npcs) npc.update(dt, now, this.collision);
    this.updateFishBubbles();
    this.updatePickups();
    this.updateRocks(dt);
    this.updateWorldAnimation(dt);
    this.updateConversation();
    this.updateDoors();
  }

  // --- Items and combat ---------------------------------------------------------

  private selectInventoryItem(index: number) {
    if (index === this.selectedItemIndex || this.player.isDead) return;
    const current = this.selectedItem;
    const next = INVENTORY_ITEMS[index].id;
    let inventory = this.inventory;
    if (next === "armor" && this.registry.get("armorEquipped") !== true && inventory.armor === 0) {
      this.toast("You don't have armor to equip.");
      return;
    }
    const updated = swapEquippedItem(inventory, current, next);
    if (!updated) {
      this.toast(`You don't have a ${INVENTORY_ITEMS[index].label} to equip.`);
      return;
    }
    inventory = updated;
    if (next === "armor" && this.registry.get("armorEquipped") !== true) {
      inventory = removeInventoryItem(inventory, "armor");
      this.player.setWearingArmor(true);
      this.registry.set("armorEquipped", true);
    }
    if (current === "shield" && next !== "shield") {
      this.player.setShieldRaised(false);
      this.registry.set("shieldRaised", false);
    }
    this.inventory = inventory;
    this.selectedItemIndex = index;
    this.registry.set("selectedItemIndex", index);
    this.player.setHeldItem(next);
  }

  private toggleShield() {
    const hasShield = this.inventory.shield > 0 || this.selectedItem === "shield";
    if (this.player.isShieldRaised) {
      this.player.setShieldRaised(false);
      this.registry.set("shieldRaised", false);
    } else if (hasShield) {
      this.player.setShieldRaised(true);
      this.registry.set("shieldRaised", true);
    }
  }

  private eatFood() {
    const inventory = this.inventory;
    if (inventory.food <= 0) {
      this.setMessage("You have no food. Buy some at the market (5 coins).");
      return;
    }
    if (this.player.hp >= this.player.maxHp) {
      this.setMessage("You're already at full health.");
      return;
    }
    this.inventory = removeInventoryItem(inventory, "food");
    this.player.heal(1);
    playHeal();
    this.setMessage("Yum! You ate some food and got back 1 heart.");
  }

  private swingSword() {
    const p = this.player;
    p.swing(this.now);
    playSwing();
    const hit = p.ahead(SWORD_REACH);
    for (const enemy of this.enemies) {
      if (enemy.dead || distance(hit.x, hit.z, enemy.pos.x, enemy.pos.z) >= SWORD_RANGE) continue;
      enemy.takeDamage(1, p.pos.x, p.pos.z, this.now);
      if (enemy.dead) this.onEnemyKilled(enemy);
    }
  }

  private onEnemyKilled(enemy: Enemy) {
    this.kills++;
    if (Math.random() < HEART_DROP_CHANCE) this.spawnPickup("heart", enemy.pos.x + 0.3, enemy.pos.z, 1);
    this.spawnPickup("coin", enemy.pos.x - 0.3, enemy.pos.z, randomBetween(2, 6));
  }

  private chopTree() {
    const p = this.player;
    p.swing(this.now);
    const tree = this.world.trees
      .map((t) => {
        const dx = t.x - p.pos.x;
        const dz = t.z - p.pos.z;
        const forward = dx * p.facing.x + dz * p.facing.z;
        const sideways = Math.abs(dx * p.facing.z - dz * p.facing.x);
        return { t, d: Math.hypot(dx, dz), forward, sideways };
      })
      .filter(({ forward, sideways }) => forward >= -0.25 && forward <= 1.75 && sideways <= 1.05)
      .sort((a, b) => a.d - b.d)[0]?.t;
    if (!tree) return;
    tree.hits++;
    playSwing();
    if (tree.hits < 3) {
      tree.shakeUntil = this.now + 300;
      this.world.treeField.tint(tree.index, tree.hits === 1 ? 0xc3b879 : 0xdbc987);
      return;
    }
    this.world.treeField.remove(tree.index);
    tree.solid.enabled = false;
    this.world.trees = this.world.trees.filter((t) => t !== tree);
    const stump = new THREE.Group();
    stump.add(boxMesh(0.42, 0.3, 0.42, 0x75492d, 0, 0, 0));
    stump.add(boxMesh(0.36, 0.03, 0.36, 0xb7864f, 0, 0.3, 0));
    stump.position.set(tree.x, 0, tree.z);
    this.world.stumps.add(stump);
    for (let i = 0; i < 3; i++) this.spawnPickup("wood", tree.x + (i - 1) * 0.5, tree.z + 0.6 + (i % 2) * 0.25, 1);
    this.setMessage("Tree chopped! Pick up the 3 wood nearby.");
  }

  private throwRock() {
    const inventory = this.inventory;
    if (inventory.rock === 0) {
      this.setMessage("Pick up a rock first.");
      return;
    }
    const p = this.player;
    p.swing(this.now);
    const start = p.ahead(0.7);
    const mesh = buildRock(start.x, start.z);
    mesh.scale.setScalar(0.7);
    this.worldGroup.add(mesh);
    this.flyingRocks.push({ mesh, pos: start, vx: p.facing.x * 12, vz: p.facing.z * 12, until: this.now + 700 });
    this.inventory = removeInventoryItem(inventory, "rock");
    this.setMessage("Rock thrown! You can pick it up again after it lands.");
  }

  private updateRocks(dt: number) {
    this.flyingRocks = this.flyingRocks.filter((rock) => {
      const blocked = this.collision.move(rock.pos, rock.vx * dt, rock.vz * dt, 0.15);
      const t = 1 - Math.max(0, rock.until - this.now) / 700;
      rock.mesh.position.set(rock.pos.x, 0.9 * Math.sin(Math.min(1, t) * Math.PI) * 0.8, rock.pos.z);
      rock.mesh.rotation.x += dt * 12;
      for (const enemy of this.enemies) {
        if (!enemy.dead && distance(rock.pos.x, rock.pos.z, enemy.pos.x, enemy.pos.z) < 0.6) {
          enemy.takeDamage(1, rock.pos.x - rock.vx, rock.pos.z - rock.vz, this.now);
          if (enemy.dead) this.onEnemyKilled(enemy);
          rock.until = 0;
        }
      }
      if (!blocked && this.now < rock.until) return true;
      rock.mesh.position.y = 0;
      rock.mesh.rotation.x = 0;
      const landed: RockResource = { mesh: rock.mesh, x: rock.pos.x, z: rock.pos.z, thrown: false, vx: 0, vz: 0, flyUntil: 0 };
      this.world.rocks.push(landed);
      return false;
    });
  }

  private spawnPickup(kind: Pickup["kind"], x: number, z: number, amount: number) {
    const mesh = new THREE.Group();
    if (kind === "heart") {
      const red = 0xe8434b;
      for (const [w, h, y] of [[0.5, 0.15, 0.3], [0.38, 0.12, 0.18], [0.22, 0.1, 0.08], [0.08, 0.08, 0]] as const) mesh.add(boxMesh(w, h, 0.14, red, 0, y, 0));
      mesh.add(boxMesh(0.2, 0.12, 0.14, red, -0.14, 0.45, 0));
      mesh.add(boxMesh(0.2, 0.12, 0.14, red, 0.14, 0.45, 0));
    } else if (kind === "coin") {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xd6a832, metalness: 0.7, roughness: 0.3, emissive: 0x3a2a00 }));
      coin.rotation.x = Math.PI / 2;
      coin.position.y = 0.25;
      coin.castShadow = true;
      mesh.add(coin);
    } else {
      const log = boxMesh(0.6, 0.18, 0.18, 0x885230, 0, 0, 0);
      mesh.add(log);
      mesh.add(boxMesh(0.04, 0.16, 0.16, 0xc28b52, 0.3, 0.01, 0));
    }
    mesh.position.set(x, 0.2, z);
    this.worldGroup.add(mesh);
    this.pickups.push({ kind, mesh, x, z, amount, born: this.now });
  }

  private updatePickups() {
    const p = this.player;
    this.pickups = this.pickups.filter((pickup) => {
      const t = (this.now - pickup.born) / 1000;
      pickup.mesh.position.y = (pickup.kind === "wood" ? 0.05 : 0.25) + (pickup.kind === "wood" ? 0 : Math.sin(t * 3) * 0.1);
      if (pickup.kind !== "wood") pickup.mesh.rotation.y = t * 2;
      const reach = pickup.kind === "wood" ? 0.75 : 0.85;
      if (p.isDead || distance(p.pos.x, p.pos.z, pickup.x, pickup.z) >= reach) return true;
      if (pickup.kind === "heart") {
        if (p.hp >= p.maxHp) return true;
        p.heal(1);
        playHeal();
        this.floatText("+1 heart", pickup.x, 1.2, pickup.z, "#ff8a8f");
      } else if (pickup.kind === "coin") {
        this.registry.set("coins", changeCoins(this.registry.get("coins"), pickup.amount));
        this.toast(`+${pickup.amount} coins`, 1400, "#ffe08a");
        this.floatText(`+${pickup.amount}`, pickup.x, 1.2, pickup.z, "#ffe08a");
      } else {
        this.inventory = addInventoryItem(this.inventory, "wood");
        this.setMessage("Picked up 1 wood.");
      }
      this.worldGroup.remove(pickup.mesh);
      return false;
    });
  }

  // --- Fishing ------------------------------------------------------------------

  private updateFishBubbles() {
    if (this.fishSpot) {
      const t = this.now / 1000;
      this.fishBubbles.forEach((b, i) => {
        const k = (t * (1.3 + i * 0.3) + i * 0.4) % 1;
        b.position.y = -0.15 + k * 0.45;
        (b.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
      });
      if (this.now < this.fishBubblesUntil) return;
      this.clearFishBubbles();
      this.nextFishBubblesAt = this.now + randomBetween(2500, 5000);
      return;
    }
    if (this.now < Math.max(this.nextFishAt, this.nextFishBubblesAt)) return;
    const a = randomFloat(0, Math.PI * 2);
    const r = Math.sqrt(Math.random());
    const spot = { x: POND_CENTER.x + Math.cos(a) * POND.width * 0.3 * r, z: POND_CENTER.y + Math.sin(a) * POND.height * 0.28 * r };
    this.fishSpot = spot;
    this.fishBubbles = [[-0.3, 0.05], [0.12, -0.2], [0.42, 0.25]].map(([dx, dz]) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb9f1f1, transparent: true, opacity: 0.85 }));
      b.position.set(spot.x + dx, -0.15, spot.z + dz);
      this.worldGroup.add(b);
      return b;
    });
    this.fishBubblesUntil = this.now + 6000;
  }

  private clearFishBubbles() {
    for (const b of this.fishBubbles) this.worldGroup.remove(b);
    this.fishBubbles = [];
    this.fishSpot = undefined;
  }

  private fishAtPond() {
    if (!this.fishSpot) {
      this.setMessage("Wait for bubbles; they mean fish are biting.");
      return;
    }
    this.player.swing(this.now);
    this.inventory = addInventoryItem(this.inventory, "fish");
    this.floatText("+1 fish", this.fishSpot.x, 0.6, this.fishSpot.z, "#b9f1f1");
    this.nextFishAt = this.now + 1800;
    this.clearFishBubbles();
    this.nextFishBubblesAt = this.nextFishAt + randomBetween(2000, 4500);
    this.setMessage("You caught a fish!");
  }

  private craftBonfire() {
    let inventory = this.inventory;
    if (inventory.wood < 3) {
      this.setMessage("You need 3 wood to craft a bonfire.");
      return;
    }
    for (let i = 0; i < 3; i++) inventory = removeInventoryItem(inventory, "wood");
    const index = inventory.bonfire;
    this.inventory = addInventoryItem(inventory, "bonfire");
    this.addBonfire(index);
    this.setMessage("Bonfire crafted!");
  }

  // --- Talking and interacting ---------------------------------------------------

  private updateConversation() {
    const p = this.player;
    const e = this.input.justPressed("KeyE") && !p.isDead;

    const door = this.world.doors
      .map((d) => ({ d, dist: distance(p.pos.x, p.pos.z, d.x, d.z + 0.5) }))
      .filter(({ dist }) => dist < 1.6)
      .sort((a, b) => a.dist - b.dist)[0]?.d;
    if (door) {
      setHudLine("prompt", door.open ? (door.label ? "Walk up the ladder to climb in" : "Door is open — walk in") : (door.label ?? "E  Open door"), PROMPT);
      if (!door.open && e) {
        door.open = true;
        door.solid.enabled = false;
        playDoorOpen();
      }
      return;
    }

    if (distance(p.pos.x, p.pos.z, CRAFTING_TABLE.x, CRAFTING_TABLE.y) < 2) {
      const wood = this.inventory.wood;
      setHudLine("prompt", this.showingMessage ? this.message : `E  Craft bonfire (3 wood; you have ${wood})`, PROMPT);
      if (!this.showingMessage && e) this.craftBonfire();
      return;
    }

    const nx = clamp(p.pos.x, POND.x, POND.x + POND.width);
    const nz = clamp(p.pos.z, POND.y, POND.y + POND.height);
    if (distance(p.pos.x, p.pos.z, nx, nz) < 1.6) {
      const rodSelected = this.selectedItem === "fishingRod";
      const hasRod = this.inventory.fishingRod > 0 || rodSelected;
      setHudLine(
        "prompt",
        this.showingMessage
          ? this.message
          : !hasRod
            ? "You need a fishing rod to fish"
            : !rodSelected
              ? "Select your fishing rod to fish"
              : this.fishSpot
                ? "Bubbles! Press E to catch a fish"
                : "Wait for bubbles to fish",
        PROMPT,
      );
      if (!this.showingMessage && rodSelected && e) this.fishAtPond();
      return;
    }

    const rock = this.world.rocks.find((r) => distance(p.pos.x, p.pos.z, r.x, r.z) < 1.3);
    if (rock) {
      setHudLine("prompt", "E  Pick up rock", PROMPT);
      if (e) {
        this.world.rocks = this.world.rocks.filter((r) => r !== rock);
        this.worldGroup.remove(rock.mesh);
        if (rock.solid) rock.solid.enabled = false;
        this.inventory = addInventoryItem(this.inventory, "rock");
        this.setMessage("Rock picked up! Select Rock with - and press SPACE to throw it.");
      }
      return;
    }

    let nearest: Npc | undefined;
    let nearestDist = 1.9;
    for (const npc of this.npcs) {
      const d = distance(p.pos.x, p.pos.z, npc.pos.x, npc.pos.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = npc;
      }
    }

    if (this.showingMessage) {
      setHudLine("prompt", this.message, PROMPT);
      return;
    }

    const tree = this.world.trees.find((t) => distance(p.pos.x, p.pos.z, t.x, t.z) < 1.6);
    if (tree && !nearest) {
      const axeSelected = this.selectedItem === "axe";
      const hasAxe = this.inventory.axe > 0 || axeSelected;
      setHudLine("prompt", !hasAxe ? "You need an axe to chop trees" : axeSelected ? "SPACE / click  Chop tree" : "Select your axe to chop trees", PROMPT);
      return;
    }

    if (!nearest) {
      setHudLineVisible("prompt", false);
      return;
    }
    nearest.faceTowards(p.pos.x, p.pos.z);

    if (nearest.activity === "shopkeeper") {
      const coins = getCoins(this.registry.get("coins"));
      setHudLine("prompt", `E Buy Food (5 coins) · F Sell Fish (4 coins) · You have ${coins}`, { ...PROMPT, fontSize: 11 });
      if (e) this.buyFood();
      if (this.input.justPressed("KeyF")) this.sellFish();
      return;
    }

    setHudLine("prompt", `E  Talk to ${nearest.name}`, PROMPT);
    if (e) {
      const line = nearest.questId
        ? this.sideQuestLine(nearest.questId)
        : nearest.name === "Elder Moss"
          ? this.elderLine()
          : nearest.lines[Math.floor(Math.random() * nearest.lines.length)];
      this.say(`${nearest.name}: ${line}`);
    }
  }

  private buyFood() {
    const coins = getCoins(this.registry.get("coins"));
    if (coins < 5) {
      this.say("Market Keeper: You need 5 coins to buy food.", 2400);
      return;
    }
    this.registry.set("coins", changeCoins(coins, -5));
    this.inventory = addInventoryItem(this.inventory, "food");
    this.say("Market Keeper: You bought food for 5 coins.", 2400);
  }

  private sellFish() {
    const inventory = this.inventory;
    if (inventory.fish < 1) {
      this.say("Market Keeper: Bring me a fish and I'll pay 4 coins.", 2400);
      return;
    }
    this.inventory = removeInventoryItem(inventory, "fish");
    this.registry.set("coins", changeCoins(this.registry.get("coins"), 4));
    this.say("Market Keeper: You sold a fish for 4 coins.", 2400);
  }

  private elderLine(): string {
    const quest = getElderQuest();
    if (quest.completed) return "Thanks again for clearing those pests, traveler.";
    if (!quest.given) {
      markElderQuestGiven();
      return `Creatures have been bothering the green. Clear out ${QUEST_KILL_TARGET} of them and I'll reward you.`;
    }
    if (this.kills >= QUEST_KILL_TARGET) {
      markElderQuestCompleted();
      addBonusMaxHp(1);
      this.player.maxHp += 1;
      this.player.heal(1);
      playQuestComplete();
      return "Wonderful, you've done it! Here — take this, it will serve you well. (+1 max HP)";
    }
    return `You've cleared ${this.kills} of ${QUEST_KILL_TARGET} so far. Keep at it!`;
  }

  private sideQuestLine(id: SideQuestId): string {
    const quest = getSideQuest(id);
    const q = SIDE_QUESTS[id];
    if (quest.completed) return q.completed;
    const inventory = this.inventory;
    const count = inventory[q.item];
    if (!quest.given) {
      markSideQuestGiven(id);
      return q.given;
    }
    if (count < q.needed) return q.waiting(count);
    this.inventory = { ...inventory, [q.item]: count - q.needed };
    this.registry.set("coins", changeCoins(this.registry.get("coins"), q.reward));
    markSideQuestCompleted(id);
    playQuestComplete();
    return `Wonderful! Here are ${q.reward} coins for your help.`;
  }

  // --- Houses -------------------------------------------------------------------

  private updateDoors() {
    const p = this.player;
    for (const door of this.world.doors) {
      // Doors swing open on their hinge.
      const target = door.open ? -1.9 : 0;
      door.mesh.rotation.y += (target - door.mesh.rotation.y) * 0.2;
      const z = door.zone;
      if (door.open && !p.isDead && p.pos.x > z.minX && p.pos.x < z.maxX && p.pos.z > z.minZ && p.pos.z < z.maxZ && p.facing.z < 0) {
        this.enterBuilding(door);
        return;
      }
    }
  }

  private transition(action: () => void, outMs = 250, holdMs = 0) {
    this.busy = true;
    this.fade.style.transition = `opacity ${outMs}ms`;
    this.fade.style.opacity = "1";
    window.setTimeout(() => {
      action();
      this.snapCamera();
      window.setTimeout(() => {
        this.fade.style.opacity = "0";
        this.busy = false;
      }, holdMs);
    }, outMs);
  }

  private enterBuilding(door: Door) {
    this.transition(() => {
      const spot = door.spot;
      const room = buildInterior(spot.variant, spot.id);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b0910);
      scene.add(room.group);
      const { hemi, sun } = this.addSkyLights(scene, 12);
      hemi.intensity = 0.6;
      sun.intensity = 1.1;
      sun.position.set(room.cols / 2 - 6, 14, room.rows + 8);
      sun.target.position.set(room.cols / 2, 0, room.rows / 2);
      for (const l of room.lights) {
        const light = new THREE.PointLight(l.color, l.intensity, l.range, 1.4);
        light.position.set(l.x, l.y, l.z);
        light.userData.flicker = l.flicker;
        light.userData.base = l.intensity;
        scene.add(light);
      }
      scene.add(this.player.rig.root);

      const rng = new Rng(spot.id);
      const loot: InventoryItemId[] = ["food", rng.pick(["sword", "bow", "axe"] as const), rng.pick(["armor", "shield"] as const)];
      const claimed = isChestClaimed(door.buildingId) || readClaimedChests(this.registry.get("claimedChests")).includes(spot.id);
      this.interior = {
        room,
        scene,
        door,
        houseId: spot.id,
        buildingId: door.buildingId,
        chestOpen: claimed,
        chestClaimed: claimed,
        storage: readStorageMap(this.registry.get("houseStorage"))[spot.id] ?? readInventory(undefined),
        loot,
        lootCoins: rng.between(6, 14),
      };
      if (claimed) room.chest.lid.rotation.x = -1.2;
      this.area = "interior";
      this.player.setPosition(room.spawn.x, room.spawn.z);
      this.player.facing = { x: 0, z: -1 };
      this.player.syncModel();
      resetTransientHudLines();
      this.minimapWrap.style.visibility = "hidden";
    });
  }

  private exitBuilding() {
    const state = this.interior!;
    this.transition(() => {
      state.door.open = false;
      state.door.solid.enabled = true;
      state.door.mesh.rotation.y = 0;
      this.worldScene.add(this.player.rig.root);
      this.area = "world";
      this.interior = undefined;
      this.player.setPosition(state.door.returnX, state.door.returnZ);
      this.player.facing = { x: 0, z: 1 };
      this.player.syncModel();
      resetTransientHudLines();
      this.minimapWrap.style.visibility = "visible";
    });
  }

  private updateInterior(attacking: boolean) {
    const state = this.interior!;
    const { room } = state;
    const p = this.player;
    if (attacking) {
      if (this.selectedItem === "food") this.eatFood();
      else p.swing(this.now);
    }
    const lidTarget = state.chestOpen ? -1.2 : 0;
    room.chest.lid.rotation.x += (lidTarget - room.chest.lid.rotation.x) * 0.15;
    for (const child of state.scene.children) {
      if (child instanceof THREE.PointLight && child.userData.flicker) child.intensity = child.userData.base * (0.85 + Math.sin(this.now / 70) * 0.1 + Math.random() * 0.08);
    }

    if (p.pos.z > room.exit.minZ && p.pos.x > room.exit.minX && p.pos.x < room.exit.maxX) {
      this.exitBuilding();
      return;
    }

    const e = this.input.justPressed("KeyE");
    if (distance(p.pos.x, p.pos.z, room.chest.x, room.chest.z) < 1.7) {
      if (!state.chestOpen) {
        setHudLine("prompt", this.showingMessage ? this.message : state.chestClaimed ? "Chest already opened" : "E  Open chest", PROMPT);
        if (e) this.openChest();
      } else {
        const selected = INVENTORY_ITEMS[this.selectedItemIndex];
        setHudLine("prompt", this.showingMessage ? this.message : `Selected: ${selected.label} · F store · G take`, PROMPT);
        const contents = INVENTORY_ITEMS.filter((item) => state.storage[item.id] > 0).map((item) => `${item.label} x${state.storage[item.id]}`);
        setHudLine("storage", `Chest: ${contents.join(", ") || "empty"}`, { x: 400, y: 505, originX: 0.5, originY: 0.5, fontSize: 11, color: "#fff2b3", background: "#1d2924", padding: 5, maxWidth: 600, align: "center" });
        if (this.input.justPressed("KeyF")) this.transferItem(true);
        if (this.input.justPressed("KeyG")) this.transferItem(false);
      }
      return;
    }
    setHudLineVisible("storage", false);

    if (distance(p.pos.x, p.pos.z, room.bed.x, room.bed.z) < 1.9) {
      setHudLine("prompt", this.showingMessage ? this.message : "E  Sleep in bed", PROMPT);
      if (!this.showingMessage && e) {
        if (canSleepNow()) this.sleepInBed();
        else this.setMessage("It's still daytime. Come back to sleep after dark.", 2500);
      }
      return;
    }
    if (this.showingMessage) setHudLine("prompt", this.message, PROMPT);
    else setHudLineVisible("prompt", false);
  }

  private sleepInBed() {
    setHudLine("prompt", "Zzz...", PROMPT);
    this.transition(
      () => {
        sleepUntilMorning();
        this.player.rest(this.now);
        this.setMessage(`Good morning! It's day ${getClock().day}. You feel rested.`, 3500);
      },
      800,
      700,
    );
  }

  private openChest() {
    const state = this.interior!;
    state.chestOpen = true;
    if (!state.chestClaimed) {
      state.chestClaimed = true;
      claimChest(state.buildingId);
      this.player.heal(this.player.maxHp);
      playChestOpen();
      for (const item of state.loot) state.storage = addInventoryItem(state.storage, item);
      this.registry.set("coins", changeCoins(this.registry.get("coins"), state.lootCoins));
      this.registry.set("claimedChests", [...readClaimedChests(this.registry.get("claimedChests")), state.houseId]);
      this.saveStorage();
      this.setMessage(`Chest contains ${state.loot.map(getItemLabel).join(", ")} and ${state.lootCoins} coins!`, 3000);
      this.floatText(`+${state.lootCoins} coins`, state.room.chest.x, 1.4, state.room.chest.z, "#ffe08a");
    } else {
      this.setMessage("Chest opened.", 1500);
    }
  }

  private transferItem(toChest: boolean) {
    const state = this.interior!;
    const item = INVENTORY_ITEMS[this.selectedItemIndex];
    const inventory = this.inventory;
    if (toChest && inventory[item.id] === 0) this.setMessage(`No ${item.label} to store.`, 1800);
    else if (!toChest && state.storage[item.id] === 0) this.setMessage(`No ${item.label} in chest.`, 1800);
    else if (toChest) {
      this.inventory = removeInventoryItem(inventory, item.id);
      state.storage = addInventoryItem(state.storage, item.id);
      this.setMessage(`Stored one ${item.label}.`, 1800);
    } else {
      this.inventory = addInventoryItem(inventory, item.id);
      state.storage = removeInventoryItem(state.storage, item.id);
      this.setMessage(`Took one ${item.label}.`, 1800);
    }
    this.saveStorage();
  }

  private saveStorage() {
    const state = this.interior!;
    const map = readStorageMap(this.registry.get("houseStorage"));
    map[state.houseId] = state.storage;
    this.registry.set("houseStorage", map);
  }

  // --- Inventory screen, saving, retry -------------------------------------------

  private refreshInventoryModal(visible: boolean) {
    updateInventoryModal({
      visible,
      page: this.inventoryPage,
      inventory: this.inventory,
      coins: getCoins(this.registry.get("coins")),
      selectedIndex: this.selectedItemIndex,
      armorEquipped: this.registry.get("armorEquipped") === true,
      shieldRaised: this.player?.isShieldRaised ?? false,
      saveStatus: this.saveStatus,
    });
  }

  private updateInventoryScreen(): boolean {
    const input = this.input;
    if (input.justPressed("KeyP")) {
      if (this.inventoryOpen) this.closeInventory();
      else {
        this.inventoryOpen = true;
        this.inventoryPage = "equipment";
        this.player.clearAttackRequest();
      }
    }
    if (!this.inventoryOpen) return false;
    if (input.justPressed("Escape")) {
      this.closeInventory();
      return true;
    }
    if (input.justPressed("ArrowLeft")) this.inventoryPage = "equipment";
    if (input.justPressed("ArrowRight")) this.inventoryPage = "save";
    this.refreshInventoryModal(true);
    return true;
  }

  private closeInventory() {
    if (!this.inventoryOpen) return;
    this.inventoryOpen = false;
    this.player.clearAttackRequest();
    this.refreshInventoryModal(false);
  }

  private saveCurrentGame(): string {
    const inside = this.area === "interior" && this.interior;
    const x = inside ? this.interior!.door.returnX : this.player.pos.x;
    const z = inside ? this.interior!.door.returnZ : this.player.pos.z;
    this.saveStatus = saveGame(this.registry, { x: x * SAVE_SCALE, y: z * SAVE_SCALE, hp: this.player.hp, kills: this.kills });
    return this.saveStatus;
  }

  private retry() {
    this.transition(() => {
      if (this.area === "interior") {
        this.worldScene.add(this.player.rig.root);
        this.area = "world";
        this.interior = undefined;
        this.minimapWrap.style.visibility = "visible";
      }
      this.player.maxHp = getMaxHp();
      this.player.rest(this.now);
      this.player.rig.body.rotation.z = 0;
      this.player.setPosition(DEFAULT_SPAWN.x, DEFAULT_SPAWN.y);
      this.kills = 0;
      for (const pickup of this.pickups) this.worldGroup.remove(pickup.mesh);
      this.pickups = [];
      this.spawnEnemies();
      resetTransientHudLines();
    });
  }

  // --- Look and feel ------------------------------------------------------------

  private updateWorldAnimation(dt: number) {
    const now = this.now;
    const w = this.world;
    w.windmillSails.rotation.z -= dt * 0.9;
    for (const beam of w.beams) beam.rotation.y += dt * 0.8;
    for (const tree of w.trees) {
      if (tree.shakeUntil > now) w.treeField.place(tree.index, Math.sin(now / 25) * 0.08);
      else if (tree.shakeUntil) {
        w.treeField.place(tree.index, 0);
        tree.shakeUntil = 0;
      }
    }
    for (const flame of this.flames) {
      const ph = flame.userData.phase as number;
      flame.scale.set(1 + Math.sin(now / 90 + ph) * 0.1, 1 + Math.sin(now / 70 + ph * 2) * 0.18, 1 + Math.cos(now / 90 + ph) * 0.1);
    }
    w.glints.forEach((g, i) => {
      (g.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.sin(now / 900 + i * 2.1)) * 0.75;
    });
    w.water.position.y = -0.32 + Math.sin(now / 1400) * 0.012;
    for (const animal of w.animals) {
      if (now >= animal.waitUntil && Math.hypot(animal.tx - animal.x, animal.tz - animal.z) < 0.1) {
        animal.tx = animal.bounds.x + Math.random() * animal.bounds.width;
        animal.tz = animal.bounds.y + Math.random() * animal.bounds.height;
        animal.waitUntil = now + randomBetween(1500, 5000);
      }
      const dx = animal.tx - animal.x;
      const dz = animal.tz - animal.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.1 && now >= animal.waitUntil - 1200) {
        const step = Math.min(d, animal.speed * dt);
        animal.x += (dx / d) * step;
        animal.z += (dz / d) * step;
        animal.root.rotation.y = Math.atan2(dx, dz);
        animal.root.position.y = Math.abs(Math.sin(now / 90)) * 0.05;
      } else {
        animal.head.rotation.x = Math.max(0, Math.sin(now / 600 + animal.x)) * 0.6;
      }
      animal.root.position.x = animal.x;
      animal.root.position.z = animal.z;
    }
    for (const cloud of this.clouds) {
      cloud.position.x += cloud.userData.speed * dt;
      if (cloud.position.x > WORLD_COLS + 20) cloud.position.x = -20;
    }
  }

  private updateLighting() {
    const night = getNightAmount();
    const r = this.renderer;
    if (this.area === "interior") {
      r.toneMappingExposure = 1.1;
      return;
    }
    const sky = DAY.sky.clone().lerp(NIGHT.sky, night);
    (this.worldScene.background as THREE.Color).copy(sky);
    this.worldScene.fog!.color.copy(sky);
    this.sun.intensity = DAY.sun + (NIGHT.sun - DAY.sun) * night;
    this.sun.color.set(0xfff0d0).lerp(new THREE.Color(0x9fb4ff), night);
    this.hemi.intensity = DAY.hemi + (NIGHT.hemi - DAY.hemi) * night;
    r.toneMappingExposure = DAY.exposure + (NIGHT.exposure - DAY.exposure) * night;
    this.world.windowMaterial.emissiveIntensity = 0.4 + night * 2.2;
    for (const cloud of this.clouds) cloud.visible = night < 0.6;
    for (const beam of this.world.beams) beam.visible = night > 0.25;

    // Sun follows the player so shadows stay crisp nearby.
    const p = this.player.pos;
    const texel = (SHADOW_SIZE * 2) / this.sun.shadow.mapSize.x;
    const ground = new THREE.Vector3(p.x, 0, p.z);
    const snapped = new THREE.Vector3()
      .addScaledVector(SUN_RIGHT, Math.round(ground.dot(SUN_RIGHT) / texel) * texel)
      .addScaledVector(SUN_UP, Math.round(ground.dot(SUN_UP) / texel) * texel)
      .addScaledVector(SUN_DIR, ground.dot(SUN_DIR));
    this.sun.target.position.copy(snapped);
    this.sun.position.copy(snapped).add(SUN_OFFSET);

    // Hand the closest lamps and fires the real point lights.
    const lit = night > 0.05;
    const sources: LightSource[] = lit
      ? this.world.lights
          .map((l) => ({ l, d: (l.x - p.x) ** 2 + (l.z - p.z) ** 2 }))
          .filter(({ d }) => d < 30 * 30)
          .sort((a, b) => a.d - b.d)
          .slice(0, LIGHT_POOL)
          .map(({ l }) => l)
      : [];
    // Bonfires glow in the day too.
    this.lightPool.forEach((light, i) => {
      const s = sources[i];
      if (!s) {
        light.intensity = 0;
        return;
      }
      light.position.set(s.x, s.y, s.z);
      light.color.setHex(s.color);
      light.distance = s.range;
      const flicker = s.flicker ? 0.85 + Math.sin(this.now / 70 + i) * 0.1 + Math.random() * 0.08 : 1;
      light.intensity = s.intensity * night * flicker;
    });
    this.playerLight.position.set(p.x, 2.2, p.z);
    this.playerLight.intensity = night * 4;
  }

  private cameraOffset() {
    const inside = this.area === "interior";
    const z = this.zoom * (inside ? 0.7 : 1);
    return new THREE.Vector3(0, 17 * z, 14 * z);
  }

  private snapCamera() {
    const p = this.player.pos;
    this.camTarget.set(p.x, 0.6, p.z);
    this.camera.position.copy(this.camTarget).add(this.cameraOffset());
    this.camera.lookAt(this.camTarget);
  }

  private updateCamera(dt: number) {
    const p = this.player.pos;
    const k = 1 - Math.exp(-dt * 8);
    this.camTarget.x += (p.x - this.camTarget.x) * k;
    this.camTarget.z += (p.z - this.camTarget.z) * k;
    this.camTarget.y = 0.6;
    const desired = this.camTarget.clone().add(this.cameraOffset());
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * 10));
    this.camera.lookAt(this.camTarget);
  }

  private updateOverlays() {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.floats = this.floats.filter((f) => {
      const age = this.now - f.born;
      if (age > f.life) {
        f.el.remove();
        return false;
      }
      if (age < 0 || this.area !== "world") {
        f.el.style.opacity = "0";
        return true;
      }
      const v = f.world.clone();
      v.y += (age / f.life) * 0.8;
      v.project(this.camera);
      f.el.style.left = `${rect.left + ((v.x + 1) / 2) * rect.width}px`;
      f.el.style.top = `${rect.top + ((1 - v.y) / 2) * rect.height}px`;
      f.el.style.opacity = String(Math.min(1, (f.life - age) / 400));
      return true;
    });
    const map = this.mapMode === "big" ? this.bigMap : this.minimap;
    const w = map.clientWidth;
    const h = map.clientHeight;
    this.minimapMarker.style.left = `${(this.player.pos.x / WORLD_COLS) * w}px`;
    this.minimapMarker.style.top = `${(this.player.pos.z / WORLD_ROWS) * h}px`;
  }
}

