import * as THREE from "three";
import type { Input } from "../core/input";
import type { InventoryItemId } from "../inventory";
import { animateWalk, buildItem, buildPerson, buildShield, type PersonRig } from "../render/models";
import { playDeath, playPlayerHurt } from "../sound";
import type { Collision } from "./collision";

export const PLAYER_RADIUS = 0.28;
const SWING_MS = 260;

export class Player {
  readonly rig: PersonRig = buildPerson("hero");
  pos = { x: 0, z: 0 };
  facing = { x: 0, z: 1 };
  hp: number;
  maxHp: number;
  speed = 5.6;

  private invulnerableUntil = 0;
  private hurtUntil = 0;
  private knock = { x: 0, z: 0 };
  private moveTarget?: { x: number; z: number };
  private heldItem: InventoryItemId = "sword";
  private heldMesh?: THREE.Object3D;
  private shield = buildShield();
  private shieldRaised = false;
  private swingStart = -Infinity;
  private walkPhase = 0;
  private walkAmount = 0;
  private attackRequested = false;

  constructor(maxHp: number, hp?: number) {
    this.maxHp = maxHp;
    this.hp = hp ?? maxHp;
    this.rig.shieldMount.add(this.shield);
    this.shield.visible = false;
    this.setHeldItem("sword");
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
      if (item === "sword" || item === "axe" || item === "bow" || item === "fishingRod") this.heldMesh.scale.setScalar(1.35);
      this.rig.hand.add(this.heldMesh);
    }
    this.updateShieldVisibility();
  }

  setWearingArmor(wearing: boolean) {
    this.rig.armor.visible = wearing;
  }

  setShieldRaised(raised: boolean) {
    this.shieldRaised = raised;
    this.updateShieldVisibility();
  }

  private updateShieldVisibility() {
    this.shield.visible = this.shieldRaised || this.heldItem === "shield";
  }

  clearAttackRequest() {
    this.attackRequested = false;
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

  update(
    dt: number,
    now: number,
    input: Input,
    collision: Collision,
    pickGround: (ndc: { x: number; y: number }) => { x: number; z: number } | null,
  ): { attacking: boolean } {
    if (this.isDead) {
      this.moveTarget = undefined;
      this.rig.root.visible = true;
      this.rig.body.rotation.z = Math.min(Math.PI / 2, this.rig.body.rotation.z + dt * 6);
      this.syncModel();
      return { attacking: false };
    }
    this.rig.body.rotation.z = 0;

    let mx = 0;
    let mz = 0;
    if (input.isDown("KeyA", "ArrowLeft")) mx -= 1;
    if (input.isDown("KeyD", "ArrowRight")) mx += 1;
    if (input.isDown("KeyW", "ArrowUp")) mz -= 1;
    if (input.isDown("KeyS", "ArrowDown")) mz += 1;

    if (input.click) {
      const target = pickGround(input.click);
      if (target) this.moveTarget = target;
      this.attackRequested = true;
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

    const len = Math.hypot(mx, mz);
    const moving = len > 0;
    if (moving) {
      mx /= len;
      mz /= len;
      this.facing.x = mx;
      this.facing.z = mz;
    }
    const blocked = collision.move(
      this.pos,
      (mx * this.speed + this.knock.x) * dt,
      (mz * this.speed + this.knock.z) * dt,
      PLAYER_RADIUS,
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

    const swingT = (now - this.swingStart) / SWING_MS;
    if (swingT >= 0 && swingT < 1) {
      // Raise the arm up and over, then chop down in front.
      const k = swingT < 0.35 ? swingT / 0.35 : 1 - (swingT - 0.35) / 0.65;
      this.rig.armR.rotation.x = -0.4 - k * 2.4;
    } else {
      const holding = this.heldMesh !== undefined;
      this.rig.armR.rotation.x = holding ? -0.45 + Math.sin(this.walkPhase) * 0.25 * this.walkAmount : Math.sin(this.walkPhase) * 0.7 * this.walkAmount;
    }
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
    this.syncModel();

    const attacking = input.justPressed("Space") || this.attackRequested;
    this.attackRequested = false;
    return { attacking };
  }

  syncModel() {
    this.rig.root.position.set(this.pos.x, 0, this.pos.z);
    this.rig.root.rotation.y = Math.atan2(this.facing.x, this.facing.z);
  }
}
