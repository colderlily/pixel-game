import * as THREE from "three";
import type { Input } from "../core/input";
import type { InventoryItemId } from "../inventory";
import { animateWalk, buildBoat, buildHat, buildHorse, buildItem, buildPerson, buildShield, type BoatModel, type HorseModel, type PersonRig } from "../render/models";
import { playChargeReady, playDeath, playPlayerHurt } from "../sound";
import type { Collision } from "./collision";
import { SEASON } from "../seasons";
import { buildGriffin, type GriffinModel } from "../render/griffin";

export const PLAYER_RADIUS = 0.28;
const SWING_MS = 260;
const SLASH_MS = 100;
const SPIN_MS = 180;
/** How long Space must be held before the sword starts to charge. */
const CHARGE_DELAY_MS = 120;
/** How long the charge takes to fill once it has started. */
const CHARGE_MS = 150;

export interface PlayerActions {
  /** A tap: use the held item (a sword slashes). */
  attacking: boolean;
  /** Released a full charge with the sword: spin attack. */
  spin: boolean;
  /** Started a dodge roll this frame (Q). */
  rolled?: boolean;
}

/** Shift let go sooner than this is a tap (jump); held longer, it's running. */
export const SHIFT_TAP_MS = 220;
/** A click closer than this (in tiles) uses your item instead of walking. */
const CLICK_USE_RANGE = 1.8;

/** Dodge roll (Q): a quick forward roll that monsters can't hit. */
const ROLL_MS = 340;
const ROLL_COOLDOWN = 650;
const ROLL_SPEED = 14;
const ROLL_SAFE_MS = 400;

/** Jump: launch speed and how hard it falls back (about 0.9 tiles high, 0.6 s in the air). */
const JUMP_SPEED = 6;
const GRAVITY = 20;
/** Coming down (after a jump or double jump) is this much faster than going up. */
const FALL_GRAVITY = GRAVITY * 3.5;

export class Player {
  readonly rig: PersonRig = buildPerson("hero");
  pos = { x: 0, z: 0 };
  /** Height of the ground under the player (stairs, balcony deck). */
  elevation = 0;
  /** Which way the camera looks (0 = north); W/A/S/D move relative to it. */
  cameraYaw = 0;
  /** Height of the current jump above the ground, and how fast it's rising. */
  jumpY = 0;
  private jumpVel = 0;
  /** Spring Shoes make jumps higher. */
  jumpBoost = 1;
  /** Quest moves: a second jump in the air, and the Jump Slash slam. */
  canDoubleJump = false;
  /** The horse you're riding, if you're on it. */
  private horse?: HorseModel;
  private airJumpUsed = false;
  private slamming = false;
  private slamLanded = false;
  private hatMesh?: THREE.Group;
  facing = { x: 0, z: 1 };
  hp: number;
  maxHp: number;
  speed = 5.6;
  /** Holding Shift to sprint makes you this much faster. */
  sprint = 1;
  /** Slowed down by something (like the hay fences at the horse race): 1 is normal speed. */
  mud = 1;

  private invulnerableUntil = 0;
  private hurtUntil = 0;
  private knock = { x: 0, z: 0 };
  private moveTarget?: { x: number; z: number };
  private heldItem: InventoryItemId = "sword";
  private heldMesh?: THREE.Object3D;
  private shield = buildShield();
  private shieldRaised = false;
  private swingStart = -Infinity;
  private slashStart = -Infinity;
  private spinStart = -Infinity;
  /** When Space went down with the sword out; undefined when not holding. */
  private chargeStart?: number;
  private chargeReady = false;
  private chargeGlow: THREE.Mesh;
  private spinTrail: THREE.Mesh;
  private slashTrail: THREE.Mesh;
  /** The sword pose actually shown; it eases toward each frame's target so nothing snaps. */
  private pose = { armX: -0.45, armY: 0, bodyY: 0, blade: Math.PI / 2 };
  private walkPhase = 0;
  private walkAmount = 0;
  private attackRequested = false;
  /** In the water (set by the game each frame): slower, low in the water, paddling. */
  swimming = false;
  /** How far down in the water you are right now (eases in and out as you wade in). */
  private swimSink = 0;
  /** 0 = at the surface, 1 = all the way under (diving for treasure). */
  diveDepth = 0;
  private swimMoving = false;
  private rollStart = -Infinity;
  /** When Shift went down (undefined while it's up). */
  private shiftSince?: number;
  private rollDir = { x: 0, z: 1 };
  /** How far round the current roll is (0 when not rolling). */
  private rollAngle = 0;

  constructor(maxHp: number, hp?: number) {
    this.maxHp = maxHp;
    this.hp = hp ?? maxHp;
    this.rig.shieldMount.add(this.shield);
    this.shield.visible = false;
    // Swing the sword arm forward first, then around the body (for the side-to-side slash).
    this.rig.armR.rotation.order = "YXZ";
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0, depthWrite: false });
    glowMat.userData.noOcclusion = true;
    this.chargeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowMat);
    this.chargeGlow.visible = false;
    this.rig.hand.add(this.chargeGlow);
    const trailMat = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    trailMat.userData.noOcclusion = true;
    this.spinTrail = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.6, 40), trailMat);
    this.spinTrail.rotation.x = -Math.PI / 2;
    this.spinTrail.position.y = 1.0;
    this.spinTrail.visible = false;
    this.rig.root.add(this.spinTrail);
    // A white crescent sweeping in front of the player, from their left round to their right.
    const slashMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    slashMat.userData.noOcclusion = true;
    this.slashTrail = new THREE.Mesh(new THREE.RingGeometry(0.9, 2.4, 40, 1, -Math.PI * 1.1, Math.PI * 1.2), slashMat);
    this.slashTrail.rotation.x = -Math.PI / 2;
    this.slashTrail.position.y = 1.05;
    this.slashTrail.visible = false;
    this.rig.root.add(this.slashTrail);
    this.setHeldItem("sword");
    // Turn first, then tip forward, so a roll goes the way you face.
    this.rig.root.rotation.order = "YXZ";
  }

  /** True while Shift has been held long enough to count as running (not a jump tap). */
  isRunHeld(now: number) {
    return this.shiftSince !== undefined && now - this.shiftSince >= SHIFT_TAP_MS;
  }

  /** Swimming and paddling along (for the splashes). */
  get isMovingInWater(): boolean {
    return this.swimming && this.swimMoving;
  }

  /** True while in the middle of a dodge roll. */
  isRolling(now: number) {
    return now - this.rollStart < ROLL_MS;
  }

  get isDead() {
    return this.hp <= 0;
  }

  isInvulnerable(now: number) {
    return now < this.invulnerableUntil;
  }

  get isShieldRaised() {
    return this.shieldRaised;
  }

  /** Put on a hat ("" for none). It sits on top of the head. */
  setHat(id: string) {
    if (this.hatMesh) this.rig.body.remove(this.hatMesh);
    this.hatMesh = undefined;
    // No hat of your own on: wear the season's hat, like everyone else.
    id ||= SEASON?.hat ?? "";
    if (!id) return;
    this.hatMesh = buildHat(id);
    // Hats are drawn a bit bigger than the head, so they're easy to see.
    this.hatMesh.scale.setScalar(1.3);
    this.hatMesh.position.set(0, 1.8, -0.02);
    this.rig.body.add(this.hatMesh);
  }

  setPosition(x: number, z: number) {
    this.pos.x = x;
    this.pos.z = z;
    this.knock.x = 0;
    this.knock.z = 0;
    this.moveTarget = undefined;
    this.syncModel();
  }

  setHeldItem(item: InventoryItemId) {
    this.heldItem = item;
    if (this.heldMesh) this.rig.hand.remove(this.heldMesh);
    this.heldMesh = undefined;
    if (item !== "shield" && item !== "armor") {
      this.heldMesh = buildItem(item);
      this.heldMesh.rotation.x = Math.PI / 2;
      // Weapons and tools a bit larger than life, so you can see what you're holding.
      if (item === "sword" || item === "axe" || item === "pickaxe" || item === "bow" || item === "fishingRod") this.heldMesh.scale.setScalar(1.35);
      this.rig.hand.add(this.heldMesh);
    }
    this.updateShieldVisibility();
  }

  /** Show armor: a full suit (chest, shoulders, belt, arm and leg guards), in plain steel or an armor set's own look. */
  setWearingArmor(wearing: boolean, suit?: { id: string; colors: { body: number; shoulder: number; trim: number } }) {
    const key = suit ? suit.id : "plain";
    if (this.armorKey !== key) {
      this.armorKey = key;
      this.buildArmor(key, suit?.colors ?? { body: 0x9aa3ab, shoulder: 0xb9c3c9, trim: 0xd6a832 });
    }
    this.rig.armor.visible = wearing;
    for (const g of this.armorLimbs) g.visible = wearing;
  }
  private armorKey = "";
  private armorLimbs: THREE.Group[] = [];

  private buildArmor(id: string, c: { body: number; shoulder: number; trim: number }) {
    // Clear the old armor.
    this.rig.armor.clear();
    for (const g of this.armorLimbs) g.parent?.remove(g);
    this.armorLimbs = [];
    const cloth = id === "leather" || id === "pirateSuit" || id === "featherSuit";
    const shiny = !cloth;
    const glow = id === "lavaSuit" || id === "auroraSuit" || id === "starSuit" || id === "crystalSuit" || id === "shadowSuit";
    const m = (color: number, emissive = false) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: shiny ? 0.35 : 0.85,
        metalness: shiny ? (id === "mithrilSuit" || id === "goldSuit" || id === "plain" ? 0.7 : 0.4) : 0,
        flatShading: true,
        ...(emissive ? { emissive: color, emissiveIntensity: 0.6 } : {}),
      });
    const body = m(c.body);
    const shoulder = m(c.shoulder);
    const trim = m(c.trim, glow);
    const box = (parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, rz = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.rotation.z = rz;
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const a = this.rig.armor;
    // Chest plate, with a raised middle and a belt with a buckle.
    box(a, 0.72, 0.64, 0.5, body, 0, 0.86, 0);
    box(a, 0.4, 0.4, 0.06, shoulder, 0, 0.86, 0.26);
    box(a, 0.74, 0.1, 0.52, trim, 0, 0.56, 0);
    box(a, 0.14, 0.12, 0.06, m(c.trim, true), 0, 0.56, 0.27);
    // A skirt of plates over the hips (a long coat for the pirate).
    if (id === "pirateSuit") {
      box(a, 0.7, 0.5, 0.48, body, 0, 0.3, -0.02);
      for (const y of [0.98, 0.84, 0.7]) box(a, 0.06, 0.06, 0.04, trim, 0.12, y, 0.27);
    } else {
      for (const x of [-0.22, 0, 0.22]) box(a, 0.22, 0.22, 0.5, cloth ? body : shoulder, x, 0.4, 0);
    }
    // Big shoulder pads.
    for (const s of [-1, 1]) {
      box(a, 0.3, 0.16, 0.36, shoulder, s * 0.43, 1.16, 0);
      box(a, 0.32, 0.05, 0.38, trim, s * 0.43, 1.08, 0);
    }
    // The emblem on the chest.
    if (id === "starSuit") {
      box(a, 0.22, 0.06, 0.04, trim, 0, 0.88, 0.3);
      box(a, 0.06, 0.22, 0.04, trim, 0, 0.88, 0.3);
      box(a, 0.16, 0.06, 0.04, trim, 0, 0.88, 0.3, Math.PI / 4);
      box(a, 0.16, 0.06, 0.04, trim, 0, 0.88, 0.3, -Math.PI / 4);
    } else if (id === "rainbowSuit") {
      [0xff4a4a, 0xff9a3a, 0xffe84a, 0x4ad96a, 0x4aa0ff, 0xa06aff].forEach((col, k) => box(a, 0.72, 0.06, 0.04, m(col), 0, 1.04 - k * 0.07, 0.26));
    } else {
      box(a, 0.16, 0.16, 0.04, trim, 0, 0.9, 0.3, Math.PI / 4);
    }
    // Special touches for some suits.
    if (id === "dragonSuit" || id === "lavaSuit") {
      // Spikes down the back and on the shoulders.
      for (const y of [1.05, 0.85, 0.65]) box(a, 0.08, 0.16, 0.12, trim, 0, y, -0.3).rotation.x = -0.4;
      for (const s of [-1, 1]) box(a, 0.08, 0.2, 0.08, trim, s * 0.5, 1.26, 0);
    }
    if (id === "featherSuit") for (const s of [-1, 1]) for (const k of [0, 1, 2]) box(a, 0.06, 0.32, 0.12, m(k === 1 ? c.trim : 0xffffff), s * (0.38 + k * 0.08), 1.3, -0.05, s * (0.3 + k * 0.25));
    if (id === "crystalSuit" || id === "frostSuit" || id === "auroraSuit") for (const s of [-1, 1]) for (const k of [0, 1]) box(a, 0.08, 0.26 - k * 0.08, 0.08, trim, s * (0.38 + k * 0.1), 1.28 - k * 0.04, 0, s * 0.25);
    if (id === "shadowSuit" || id === "starSuit" || id === "goldSuit") box(a, 0.66, 0.9, 0.04, m(id === "goldSuit" ? 0xc0392b : c.shoulder), 0, 0.62, -0.28); // a cape
    if (id === "chainmail") for (let y = 0.62; y < 1.05; y += 0.1) box(a, 0.74, 0.02, 0.52, shoulder, 0, y, 0);
    // Arm guards (they swing with your arms): a sleeve and a bracer at the wrist.
    for (const arm of [this.rig.armL, this.rig.armR]) {
      const g = new THREE.Group();
      box(g, 0.22, 0.3, 0.26, body, 0, -0.2, 0);
      box(g, 0.2, 0.14, 0.24, trim, 0, -0.52, 0);
      arm.add(g);
      this.armorLimbs.push(g);
    }
    // Leg guards (they swing with your legs): a shin plate and a knee cap.
    for (const leg of [this.rig.legL, this.rig.legR]) {
      const g = new THREE.Group();
      box(g, 0.25, 0.3, 0.28, cloth ? body : shoulder, 0, -0.25, 0.01);
      box(g, 0.2, 0.1, 0.06, trim, 0, -0.08, 0.15);
      leg.add(g);
      this.armorLimbs.push(g);
    }
  }

  /** Armor stopped a hit: no damage, just a little push back. */
  shrugOff(fromX: number, fromZ: number, now: number) {
    this.invulnerableUntil = now + 600;
    this.push(fromX, fromZ, 5);
  }

  setShieldRaised(raised: boolean) {
    this.shieldRaised = raised;
    this.updateShieldVisibility();
  }

  private updateShieldVisibility() {
    this.shield.visible = this.shieldRaised || this.heldItem === "shield";
  }

  /** 0..1 while charging the sword, 0 otherwise. */
  chargeAmount(now: number) {
    if (this.chargeStart === undefined) return 0;
    return Math.max(0, Math.min(1, (now - this.chargeStart - CHARGE_DELAY_MS) / CHARGE_MS));
  }

  isSpinning(now: number) {
    return now - this.spinStart < SPIN_MS;
  }

  private cancelCharge() {
    this.chargeStart = undefined;
    this.chargeReady = false;
  }

  clearAttackRequest() {
    this.attackRequested = false;
    this.cancelCharge();
    this.moveTarget = undefined;
  }

  heal(amount: number) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  takeDamage(amount: number, fromX: number, fromZ: number, now: number): boolean {
    if (this.isDead || this.isInvulnerable(now)) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnerableUntil = now + 900;
    this.hurtUntil = now + 900;
    if (this.hp <= 0) playDeath();
    else playPlayerHurt();
    this.push(fromX, fromZ, 7);
    return true;
  }

  blockDamage(fromX: number, fromZ: number, now: number): boolean {
    if (!this.shieldRaised || this.isDead || this.isInvulnerable(now)) return false;
    this.invulnerableUntil = now + 500;
    this.push(fromX, fromZ, 5);
    return true;
  }

  rest(now: number) {
    this.hp = this.maxHp;
    this.invulnerableUntil = now + 1500;
    this.hurtUntil = 0;
    this.knock.x = 0;
    this.knock.z = 0;
  }

  private push(fromX: number, fromZ: number, strength: number) {
    const dx = this.pos.x - fromX;
    const dz = this.pos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    this.knock.x = (dx / len) * strength;
    this.knock.z = (dz / len) * strength;
  }

  /** Point just in front of the player, `reach` tiles away. */
  ahead(reach: number) {
    return { x: this.pos.x + this.facing.x * reach, z: this.pos.z + this.facing.z * reach };
  }

  swing(now: number) {
    this.swingStart = now;
  }

  // --- Sailing -------------------------------------------------------------

  private boat?: BoatModel;
  private boatVel = { x: 0, z: 0 };
  private boatTilt = 0;
  private boatBob = 0;
  /** How fast the boat sails at full speed (tiles a second). */
  sailSpeed = 11;

  /** Boing! Thrown up in the air (a trampoline). */
  bounce(power: number) {
    if (this.jumpY > 0.05 || this.isDead || this.boat || this.griffin) return;
    this.jumpVel = JUMP_SPEED * power;
    this.jumpY = 0.001;
  }

  get isSailing(): boolean {
    return !!this.boat;
  }

  /** How fast the boat is going right now (0 to 1 of full speed). */
  get sailPace(): number {
    return Math.min(1, Math.hypot(this.boatVel.x, this.boatVel.z) / this.sailSpeed);
  }

  /** Climb into your boat (true) or step out of it (false). */
  setSailing(on: boolean) {
    if (on === !!this.boat) return;
    if (on) {
      this.setRiding(false);
      this.cancelCharge();
      this.moveTarget = undefined;
      this.boat = buildBoat();
      this.rig.root.add(this.boat.root);
      this.boatVel = { x: 0, z: 0 };
      // Sitting on the seat, facing forward.
      this.rig.body.position.set(0, -0.32, -0.85);
      this.rig.legL.rotation.set(-1.35, 0, 0);
      this.rig.legR.rotation.set(-1.35, 0, 0);
    } else if (this.boat) {
      this.rig.root.remove(this.boat.root);
      this.boat = undefined;
      this.boatTilt = 0;
      this.rig.body.position.set(0, 0, 0);
      this.rig.legL.rotation.set(0, 0, 0);
      this.rig.legR.rotation.set(0, 0, 0);
      this.rig.root.rotation.z = 0;
      if (this.heldMesh) this.heldMesh.visible = true;
    }
  }

  /** Steering the boat: it speeds up and slows down gently, and turns the way it's going. */
  private sail(dt: number, now: number, mx: number, mz: number, input: Input, collision: Collision): PlayerActions {
    const boat = this.boat!;
    const len = Math.hypot(mx, mz);
    const want = len ? { x: (mx / len) * this.sailSpeed, z: (mz / len) * this.sailSpeed } : { x: 0, z: 0 };
    const k = 1 - Math.exp(-dt * (len ? 1.3 : 0.9));
    this.boatVel.x += (want.x - this.boatVel.x) * k;
    this.boatVel.z += (want.z - this.boatVel.z) * k;
    const speed = Math.hypot(this.boatVel.x, this.boatVel.z);
    // Turn smoothly toward the way you're sailing.
    let turn = 0;
    if (speed > 0.3) {
      const cur = Math.atan2(this.facing.x, this.facing.z);
      const goal = Math.atan2(this.boatVel.x, this.boatVel.z);
      let diff = goal - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turn = diff * Math.min(1, dt * 4);
      const a = cur + turn;
      this.facing.x = Math.sin(a);
      this.facing.z = Math.cos(a);
    }
    const blocked = collision.move(this.pos, (this.boatVel.x + this.knock.x) * dt, (this.boatVel.z + this.knock.z) * dt, 0.7, true);
    if (blocked) {
      // Bumped the shore: lose most of the speed.
      this.boatVel.x *= 0.5;
      this.boatVel.z *= 0.5;
    }
    const decay = Math.exp(-dt * 10);
    this.knock.x *= decay;
    this.knock.z *= decay;
    // Rock on the waves, lean into turns, and the sail fills with wind when you go fast.
    this.boatBob += dt * (2 + speed * 0.15);
    const pace = this.sailPace;
    this.boatTilt += (-turn / Math.max(dt, 0.001) * 0.04 - this.boatTilt) * Math.min(1, dt * 3);
    this.boatTilt = Math.max(-0.25, Math.min(0.25, this.boatTilt));
    boat.sail.scale.x = 1 + pace * 2.2;
    boat.sail.rotation.y = 0.15 + pace * 0.1;
    boat.flag.rotation.y = Math.sin(now / 120) * 0.4;
    this.rig.armR.rotation.set(-0.6, 0, 0);
    this.rig.armL.rotation.set(-0.6, 0, 0);
    if (this.heldMesh) this.heldMesh.visible = false;
    this.rig.root.visible = now >= this.hurtUntil || Math.floor(now / 80) % 2 === 0;
    this.rollAngle = 0;
    this.syncModel();
    const bob = Math.sin(this.boatBob) * 0.05;
    this.rig.root.position.y += bob;
    this.rig.root.rotation.z = this.boatTilt + Math.sin(this.boatBob * 0.7) * 0.04;
    this.rig.root.rotation.x = Math.sin(this.boatBob * 1.1) * 0.03;
    input.click = null;
    return { attacking: false, spin: false };
  }

  private griffin?: GriffinModel;

  /** Flying on the griffin, high over everything. */
  get isFlying(): boolean {
    return !!this.griffin;
  }

  setFlying(on: boolean) {
    if (on === !!this.griffin) return;
    if (on) {
      this.setRiding(false);
      this.cancelCharge();
      this.moveTarget = undefined;
      this.griffin = buildGriffin();
      this.rig.root.add(this.griffin.root);
    } else if (this.griffin) {
      this.rig.root.remove(this.griffin.root);
      this.griffin = undefined;
      this.rig.body.position.y = 0;
      this.rig.legL.rotation.set(0, 0, 0);
      this.rig.legR.rotation.set(0, 0, 0);
    }
  }

  get isRiding(): boolean {
    return !!this.horse;
  }

  /** Climb onto your horse (true) or hop off (false). */
  setRiding(on: boolean) {
    if (on === !!this.horse) return;
    if (on && (this.boat || this.griffin)) return;
    if (on) {
      this.horse = buildHorse();
      this.rig.root.add(this.horse.root);
    } else if (this.horse) {
      this.rig.root.remove(this.horse.root);
      this.horse = undefined;
      this.rig.body.position.y = 0;
      this.rig.legL.rotation.set(0, 0, 0);
      this.rig.legR.rotation.set(0, 0, 0);
    }
  }

  /** In the air, high enough to start a Jump Slash. */
  get canSlam(): boolean {
    return this.jumpY > 0.2 && !this.slamming && !this.isDead;
  }

  /** Jump Slash: dive straight down, sword first. */
  startSlam(now: number) {
    this.slamming = true;
    this.jumpVel = -16;
    this.slashStart = now;
  }

  /** True once, on the frame a Jump Slash hits the ground. */
  takeSlamLanding(): boolean {
    const landed = this.slamLanded;
    this.slamLanded = false;
    return landed;
  }

  /** A side-to-side sword slash, from the player's left to their right. */
  slash(now: number) {
    this.slashStart = now;
  }

  /** A new slash can start once the last one is most of the way through, so swings never restart mid-air. */
  canSlash(now: number) {
    return now - this.slashStart >= SLASH_MS * 0.75 && !this.isSpinning(now);
  }

  update(
    dt: number,
    now: number,
    input: Input,
    collision: Collision,
    pickGround: (ndc: { x: number; y: number }) => { x: number; z: number } | null,
  ): PlayerActions {
    if (this.isDead) {
      this.cancelCharge();
      this.moveTarget = undefined;
      this.rig.root.visible = true;
      this.rig.body.rotation.z = Math.min(Math.PI / 2, this.rig.body.rotation.z + dt * 6);
      this.rollAngle = 0;
      this.syncModel();
      return { attacking: false, spin: false };
    }
    this.rig.body.rotation.z = 0;

    let mx = 0;
    let mz = 0;
    if (input.isDown("KeyA", "ArrowLeft")) mx -= 1;
    if (input.isDown("KeyD", "ArrowRight")) mx += 1;
    if (input.isDown("KeyW", "ArrowUp")) mz -= 1;
    if (input.isDown("KeyS", "ArrowDown")) mz += 1;
    if ((mx || mz) && this.cameraYaw) {
      // Turn the keys to match the camera, so W always walks away from it.
      const c = Math.cos(this.cameraYaw);
      const s = Math.sin(this.cameraYaw);
      [mx, mz] = [mx * c + mz * s, -mx * s + mz * c];
    }
    if (this.boat) return this.sail(dt, now, mx, mz, input, collision);

    // Shift: a quick tap jumps, holding it down runs (so running never makes you jump first).
    const shiftDown = input.isDown("ShiftLeft", "ShiftRight");
    if (shiftDown && this.shiftSince === undefined) this.shiftSince = now;
    let jumpPressed = false;
    if (!shiftDown && this.shiftSince !== undefined) {
      jumpPressed = now - this.shiftSince < SHIFT_TAP_MS;
      this.shiftSince = undefined;
    }
    if (this.swimming || this.griffin) jumpPressed = false;
    if (jumpPressed && this.jumpY === 0 && !this.isDead) {
      this.jumpVel = JUMP_SPEED * this.jumpBoost;
      this.jumpY = 0.001;
      this.airJumpUsed = false;
    } else if (jumpPressed && this.jumpY > 0 && this.canDoubleJump && !this.airJumpUsed && !this.slamming && !this.isDead) {
      // Double Jump: one more push up while in the air.
      this.jumpVel = JUMP_SPEED * this.jumpBoost * 0.9;
      this.airJumpUsed = true;
    }
    if (this.jumpY > 0) {
      this.jumpVel -= (this.jumpVel < 0 ? FALL_GRAVITY : GRAVITY) * dt;
      this.jumpY = Math.max(0, this.jumpY + this.jumpVel * dt);
      if (this.jumpY === 0) {
        this.jumpVel = 0;
        if (this.slamming) {
          this.slamming = false;
          this.slamLanded = true;
        }
      }
    }

    // Clicking: right next to you uses your item (facing that way); farther away walks you there.
    // It never does both, so walking can't eat your food or throw your rock by mistake.
    if (input.click) {
      const target = pickGround(input.click);
      if (target) {
        const dx = target.x - this.pos.x;
        const dz = target.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < CLICK_USE_RANGE) {
          if (d > 0.05) this.facing = { x: dx / d, z: dz / d };
          this.moveTarget = undefined;
          this.attackRequested = true;
        } else this.moveTarget = target;
      }
    }

    if (mx || mz) {
      this.moveTarget = undefined;
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.pos.x;
      const dz = this.moveTarget.z - this.pos.z;
      if (Math.hypot(dx, dz) < 0.35) this.moveTarget = undefined;
      else {
        mx = dx;
        mz = dz;
      }
    }

    // Sword charge: hold Space, let go once it's full to spin.
    let spin = false;
    const swordOut = this.heldItem === "sword";
    if (swordOut && input.justPressed("Space")) {
      this.chargeStart = now;
      this.chargeReady = false;
    }
    if (this.chargeStart !== undefined) {
      if (!swordOut) this.cancelCharge();
      else if (!input.isDown("Space")) {
        if (this.chargeReady) {
          spin = true;
          this.spinStart = now;
        }
        this.cancelCharge();
      } else if (!this.chargeReady && this.chargeAmount(now) >= 1) {
        this.chargeReady = true;
        playChargeReady();
      }
    }
    // Dodge roll with Q: the way you're walking, or straight ahead.
    let rolled = false;
    if (input.justPressed("KeyQ") && !this.horse && !this.griffin && !this.swimming && this.jumpY === 0 && now - this.rollStart >= ROLL_COOLDOWN) {
      const l = Math.hypot(mx, mz);
      this.rollDir = l > 0 ? { x: mx / l, z: mz / l } : { x: this.facing.x, z: this.facing.z };
      this.rollStart = now;
      this.invulnerableUntil = Math.max(this.invulnerableUntil, now + ROLL_SAFE_MS);
      this.moveTarget = undefined;
      this.cancelCharge();
      rolled = true;
    }
    const rollT = (now - this.rollStart) / ROLL_MS;
    const rolling = rollT >= 0 && rollT < 1;
    if (rolling) {
      mx = this.rollDir.x;
      mz = this.rollDir.z;
    }
    this.rollAngle = rolling ? (1 - Math.pow(1 - rollT, 2)) * Math.PI * 2 : 0;
    const charging = this.chargeAmount(now) > 0;

    const len = Math.hypot(mx, mz);
    const moving = len > 0;
    if (moving) {
      mx /= len;
      mz /= len;
      this.facing.x = mx;
      this.facing.z = mz;
    }
    const pace = rolling ? ROLL_SPEED * (1 - rollT * 0.6) : this.speed * this.sprint * (charging ? 0.55 : 1) * (this.swimming ? 0.55 : 1) * (this.griffin ? 2.6 : 1) * this.mud;
    const blocked = collision.move(
      this.pos,
      (mx * pace + this.knock.x) * dt,
      (mz * pace + this.knock.z) * dt,
      PLAYER_RADIUS,
      true,
    );
    if (blocked && this.moveTarget && !(input.isDown("KeyA", "KeyD", "KeyW", "KeyS"))) {
      // Clicked somewhere we can't walk straight to: stop rather than jitter.
      const dx = this.moveTarget.x - this.pos.x;
      const dz = this.moveTarget.z - this.pos.z;
      if (Math.hypot(dx, dz) < 1.2) this.moveTarget = undefined;
    }
    const decay = Math.exp(-dt * 10);
    this.knock.x *= decay;
    this.knock.z *= decay;

    // Animation
    this.walkAmount += ((moving ? 1 : 0) - this.walkAmount) * Math.min(1, dt * 10);
    if (moving) this.walkPhase += dt * 11;
    animateWalk(this.rig, this.walkPhase, this.walkAmount);
    if (this.griffin) {
      // Riding on its back, wings flapping (faster when you're flying along).
      const g = this.griffin;
      const flap = Math.sin(now / (moving ? 110 : 220)) * (moving ? 0.7 : 0.35);
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
      g.root.position.y = Math.sin(now / 300) * 0.08;
      g.head.rotation.x = Math.sin(now / 500) * 0.08;
      for (const leg of g.legs) leg.rotation.x = 0.9;
      this.rig.body.position.y = 0.95 + g.root.position.y;
      this.rig.legL.rotation.set(-0.5, 0, -0.5);
      this.rig.legR.rotation.set(-0.5, 0, 0.5);
    } else if (this.horse) {
      // Sitting in the saddle: legs out to the sides, and the horse trots.
      const trot = Math.sin(this.walkPhase * 0.9);
      this.rig.body.position.y = 0.78 + Math.abs(trot) * 0.08 * this.walkAmount;
      this.rig.legL.rotation.set(-0.5, 0, -0.45);
      this.rig.legR.rotation.set(-0.5, 0, 0.45);
      const [fl, fr, bl, br] = this.horse.legs;
      const swing = trot * 0.6 * this.walkAmount;
      fl.rotation.x = swing;
      br.rotation.x = swing;
      fr.rotation.x = -swing;
      bl.rotation.x = -swing;
      this.horse.head.rotation.x = Math.sin(this.walkPhase * 1.8) * 0.08 * this.walkAmount;
      this.horse.root.position.y = Math.abs(trot) * 0.05 * this.walkAmount;
    }

    const swingT = (now - this.swingStart) / SWING_MS;
    const slashT = (now - this.slashStart) / SLASH_MS;
    const spinT = (now - this.spinStart) / SPIN_MS;
    const charge = this.chargeAmount(now);
    const arm = this.rig.armR;
    const holding = this.heldMesh !== undefined;
    // Where the arm, body and blade should be this frame...
    let target = {
      armX: holding ? -0.45 + Math.sin(this.walkPhase) * 0.25 * this.walkAmount : Math.sin(this.walkPhase) * 0.7 * this.walkAmount,
      armY: 0,
      bodyY: 0,
      blade: Math.PI / 2,
    };
    let ease = 18;
    let spinOffset = 0;
    const slashing = slashT >= 0 && slashT < 1;
    if (spinT >= 0 && spinT < 1) {
      // Full turn with the blade held straight out.
      const e = 1 - Math.pow(1 - spinT, 2);
      spinOffset = -e * Math.PI * 2;
      target = { armX: -1.5, armY: 0.5, bodyY: 0, blade: Math.PI };
      ease = 40;
    } else if (slashing) {
      // Wind up to the left, sweep across the front, then follow through to the right.
      const smooth = (t: number) => t * t * (3 - 2 * t);
      const sweep = slashT < 0.18 ? 0 : slashT < 0.7 ? smooth((slashT - 0.18) / 0.52) : 1;
      const armY = 1.5 - sweep * 3.1;
      target = { armX: -1.45, armY, bodyY: 0.4 - sweep * 0.8, blade: Math.PI };
      ease = slashT < 0.7 ? 90 : 30;
    } else if (this.chargeStart !== undefined) {
      // Still holding Space: go straight from the slash into the wind-up (no dip back to rest).
      target = { armX: -1.2, armY: 1.5, bodyY: 0.45, blade: Math.PI };
      ease = 35;
    } else if (swingT >= 0 && swingT < 1) {
      // Tools: raise the arm up and over, then chop down in front.
      const k = swingT < 0.35 ? swingT / 0.35 : 1 - (swingT - 0.35) / 0.65;
      target.armX = -0.4 - k * 2.4;
      ease = 40;
    }
    // ...and ease toward it, so poses blend instead of snapping.
    const k = 1 - Math.exp(-dt * ease);
    const pose = this.pose;
    pose.armX += (target.armX - pose.armX) * k;
    pose.armY += (target.armY - pose.armY) * k;
    pose.bodyY += (target.bodyY - pose.bodyY) * k;
    pose.blade += (target.blade - pose.blade) * k;
    arm.rotation.x = pose.armX;
    arm.rotation.y = pose.armY;
    this.rig.body.rotation.y = pose.bodyY;
    if (this.heldMesh && this.heldItem === "sword") this.heldMesh.rotation.x = pose.blade;

    // The slash swoosh: brightest mid-swing.
    const swoosh = this.slashTrail.material as THREE.MeshBasicMaterial;
    this.slashTrail.visible = slashing && slashT > 0.15;
    if (this.slashTrail.visible) swoosh.opacity = 0.6 * Math.sin(Math.min(1, (slashT - 0.15) / 0.7) * Math.PI);

    // Charge glow: grows while charging, pulses bright once full.
    const glow = this.chargeGlow.material as THREE.MeshBasicMaterial;
    this.chargeGlow.visible = charge > 0;
    if (charge > 0) {
      const pulse = this.chargeReady ? 0.75 + Math.sin(now / 45) * 0.25 : 0.35 * charge;
      glow.opacity = pulse;
      glow.color.setHex(this.chargeReady ? 0xfff6c8 : 0x9fe6ff);
      this.chargeGlow.scale.setScalar(0.5 + charge * 0.9);
      this.chargeGlow.position.set(0, -0.6, 0);
    }
    const trail = this.spinTrail.material as THREE.MeshBasicMaterial;
    this.spinTrail.visible = spinT >= 0 && spinT < 1;
    if (this.spinTrail.visible) trail.opacity = 0.55 * (1 - spinT);

    if (this.shieldRaised) {
      this.rig.armL.rotation.x = -1.35;
      this.shield.rotation.y = Math.PI / 2;
      this.shield.position.set(0.1, 0, 0.25);
    } else {
      this.shield.rotation.y = 0;
      this.shield.position.set(0, 0, 0);
    }

    // Blink while recovering from a hit.
    this.rig.root.visible = now >= this.hurtUntil || Math.floor(now / 80) % 2 === 0;

    // Swimming: arms paddle, the item stays out of the way, and you sink down to your shoulders.
    this.swimMoving = moving;
    this.swimSink += ((this.swimming ? 1 : 0) - this.swimSink) * Math.min(1, dt * 6);
    if (this.swimming) {
      const stroke = now / 260;
      this.rig.armR.rotation.set(-1.6 + Math.sin(stroke) * (moving ? 1.1 : 0.3), 0, 0);
      this.rig.armL.rotation.set(-1.6 - Math.sin(stroke) * (moving ? 1.1 : 0.3), 0, 0);
      this.rig.legL.rotation.x = Math.sin(stroke * 2) * 0.4;
      this.rig.legR.rotation.x = -Math.sin(stroke * 2) * 0.4;
      this.cancelCharge();
    }
    if (this.heldMesh) this.heldMesh.visible = !this.swimming;
    this.syncModel(spinOffset);

    const attacking = !rolling && !this.swimming && !this.griffin && (input.justPressed("Space") || this.attackRequested);
    this.attackRequested = false;
    return { attacking, spin, rolled };
  }

  syncModel(spinOffset = 0) {
    // Rolling: tip head over heels around the middle of the body (not the feet).
    const a = this.rollAngle;
    const mid = 0.5;
    const up = a ? mid * (1 - Math.cos(a)) : 0;
    const fwd = a ? -mid * Math.sin(a) : 0;
    this.rig.root.position.set(this.pos.x + this.facing.x * fwd, this.elevation + this.jumpY + up, this.pos.z + this.facing.z * fwd);
    this.rig.root.rotation.y = Math.atan2(this.facing.x, this.facing.z) + spinOffset;
    this.rig.root.rotation.x = a;
    // Low in the water while swimming, bobbing gently (head and shoulders above the waves).
    if (this.swimSink > 0.01) this.rig.root.position.y -= this.swimSink * (0.78 + Math.sin(performance.now() / 500) * 0.04) + this.diveDepth * 1.9;
  }
}
