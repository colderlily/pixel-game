import Phaser from "phaser";
import { playPlayerHurt, playDeath } from "../sound";
import type { InventoryItemId } from "../inventory";

export const PLAYER_SCALE = 1.2;

export type Facing = "up" | "down" | "left" | "right";

export interface PlayerOptions {
  speed?: number;
  maxHp?: number;
  hp?: number;
}

export class Player {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  facing: Facing = "down";
  maxHp: number;
  hp: number;

  private scene: Phaser.Scene;
  private speed: number;
  private walkTime = 0;
  private invulnerableUntil = 0;
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd: Record<"up" | "down" | "left" | "right", Phaser.Input.Keyboard.Key>;
  private attackKey: Phaser.Input.Keyboard.Key;
  private heldItemGraphics: Phaser.GameObjects.Graphics;
  private armorGraphics: Phaser.GameObjects.Graphics;
  private shieldGraphics: Phaser.GameObjects.Graphics;
  private heldItem: InventoryItemId = "sword";
  private wearingArmor = false;
  private shieldRaised = false;
  private pointerAttackRequested = false;
  private pointerMoveTarget?: { x: number; y: number };

  private readonly onPointerDown = (pointer: Phaser.Input.Pointer) => {
    this.pointerAttackRequested = true;
    this.pointerMoveTarget = { x: pointer.worldX, y: pointer.worldY };
  };

  constructor(scene: Phaser.Scene, x: number, y: number, options: PlayerOptions = {}) {
    this.scene = scene;
    this.speed = options.speed ?? 90;
    this.maxHp = options.maxHp ?? 5;
    this.hp = options.hp ?? this.maxHp;

    this.sprite = scene.physics.add.sprite(x, y, "tiny-dungeon", 86);
    this.sprite.setCollideWorldBounds(true);
    this.sprite.setSize(10, 10);
    this.sprite.setOffset(3, 5);
    this.sprite.setScale(PLAYER_SCALE);
    this.heldItemGraphics = scene.add.graphics().setVisible(false);
    this.armorGraphics = scene.add.graphics().setVisible(false);
    this.shieldGraphics = scene.add.graphics().setVisible(false);
    this.heldItemGraphics.setScale(PLAYER_SCALE);
    this.armorGraphics.setScale(PLAYER_SCALE);
    this.shieldGraphics.setScale(PLAYER_SCALE);

    this.cursors = scene.input.keyboard!.createCursorKeys();
    this.wasd = {
      up: scene.input.keyboard!.addKey("W"),
      down: scene.input.keyboard!.addKey("S"),
      left: scene.input.keyboard!.addKey("A"),
      right: scene.input.keyboard!.addKey("D"),
    };
    this.attackKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    });
  }

  get x() {
    return this.sprite.x;
  }

  get y() {
    return this.sprite.y;
  }

  get isDead() {
    return this.hp <= 0;
  }

  get isInvulnerable() {
    return this.scene.time.now < this.invulnerableUntil;
  }

  get isShieldRaised() {
    return this.shieldRaised;
  }

  setHeldItem(item: InventoryItemId) {
    this.heldItem = item;
    this.updateHeldItemVisibility();
  }

  setWearingArmor(wearing: boolean) {
    this.wearingArmor = wearing;
    this.armorGraphics.setVisible(wearing);
  }

  setShieldRaised(raised: boolean) {
    this.shieldRaised = raised;
    this.shieldGraphics.setVisible(raised);
    this.updateHeldItemVisibility();
  }

  clearAttackRequest() {
    this.pointerAttackRequested = false;
    this.pointerMoveTarget = undefined;
  }

  blockDamage(fromX: number, fromY: number): boolean {
    if (!this.shieldRaised || this.isDead || this.isInvulnerable) return false;

    this.invulnerableUntil = this.scene.time.now + 500;
    const angle = Phaser.Math.Angle.Between(fromX, fromY, this.sprite.x, this.sprite.y);
    this.sprite.setVelocity(Math.cos(angle) * 120, Math.sin(angle) * 120);
    return true;
  }

  /** Returns whether an attack input was just pressed this frame. */
  update(delta: number): { attacking: boolean } {
    if (this.isDead) {
      this.sprite.setVelocity(0, 0);
      this.pointerMoveTarget = undefined;
      return { attacking: false };
    }

    const left = this.cursors.left.isDown || this.wasd.left.isDown;
    const right = this.cursors.right.isDown || this.wasd.right.isDown;
    const up = this.cursors.up.isDown || this.wasd.up.isDown;
    const down = this.cursors.down.isDown || this.wasd.down.isDown;

    const velocity = new Phaser.Math.Vector2(0, 0);
    if (left) velocity.x -= 1;
    if (right) velocity.x += 1;
    if (up) velocity.y -= 1;
    if (down) velocity.y += 1;

    if (velocity.length() > 0) {
      this.pointerMoveTarget = undefined;
    } else if (this.pointerMoveTarget) {
      const dx = this.pointerMoveTarget.x - this.sprite.x;
      const dy = this.pointerMoveTarget.y - this.sprite.y;
      if (Math.hypot(dx, dy) < 6) {
        this.pointerMoveTarget = undefined;
      } else {
        velocity.set(dx, dy).normalize();
      }
    }

    const isMoving = velocity.length() > 0;
    velocity.normalize().scale(this.speed);
    this.sprite.setVelocity(velocity.x, velocity.y);

    if (isMoving) {
      if (Math.abs(velocity.x) > Math.abs(velocity.y)) {
        this.facing = velocity.x < 0 ? "left" : "right";
      } else {
        this.facing = velocity.y < 0 ? "up" : "down";
      }
    }

    if (velocity.x < 0) this.sprite.setFlipX(true);
    else if (velocity.x > 0) this.sprite.setFlipX(false);

    if (isMoving) {
      this.walkTime += delta;
      const stride = this.walkTime * 0.012;
      const squash = Math.sin(stride) * 0.08;
      const waddle = Math.sin(stride) * 4;
      this.sprite.setScale(PLAYER_SCALE * (1 - squash * 0.5), PLAYER_SCALE * (1 + squash));
      this.sprite.setAngle(waddle);
    } else {
      this.walkTime = 0;
      this.sprite.setScale(PLAYER_SCALE);
      this.sprite.setAngle(0);
    }

    this.sprite.setDepth(this.sprite.y);
    const heldDirections: Record<Facing, { dx: number; dy: number; angle: number }> = {
      up: { dx: 0, dy: -9, angle: 0 },
      down: { dx: 0, dy: 9, angle: 180 },
      left: { dx: -9, dy: 0, angle: -90 },
      right: { dx: 9, dy: 0, angle: 90 },
    };
    const swordDirections: Record<Facing, { dx: number; dy: number; angle: number }> = {
      up: { dx: 0, dy: -2, angle: 0 },
      down: { dx: 0, dy: 2, angle: 180 },
      left: { dx: -2, dy: 0, angle: -90 },
      right: { dx: 2, dy: 0, angle: 90 },
    };
    const axeDirections: Record<Facing, { dx: number; dy: number; angle: number }> = {
      up: { dx: -5, dy: 2, angle: 0 },
      down: { dx: 5, dy: 1, angle: 180 },
      left: { dx: -2, dy: 4, angle: -90 },
      right: { dx: 2, dy: 4, angle: 90 },
    };
    const fishingRodDirections: Record<Facing, { dx: number; dy: number; angle: number }> = {
      up: { dx: -4, dy: -2, angle: -25 },
      down: { dx: 4, dy: 2, angle: 25 },
      left: { dx: -4, dy: 1, angle: -55 },
      right: { dx: 4, dy: 1, angle: 55 },
    };
    const shieldPositions: Record<Facing, { dx: number; dy: number; angle: number }> = {
      up: { dx: -7, dy: 2, angle: 0 },
      down: { dx: 7, dy: 2, angle: 0 },
      left: { dx: 0, dy: -7, angle: 0 },
      right: { dx: 0, dy: 7, angle: 0 },
    };
    const held = heldDirections[this.facing];
    const itemPose =
      this.heldItem === "sword"
        ? swordDirections[this.facing]
        : this.heldItem === "axe"
          ? axeDirections[this.facing]
          : this.heldItem === "fishingRod"
            ? fishingRodDirections[this.facing]
            : this.heldItem === "shield"
              ? shieldPositions[this.facing]
              : held;
    this.drawHeldItem(itemPose.dx, itemPose.dy, itemPose.angle);
    this.drawWornArmor();
    this.drawShield();

    const attacking = Phaser.Input.Keyboard.JustDown(this.attackKey) || this.pointerAttackRequested;
    this.pointerAttackRequested = false;
    return { attacking };
  }

  heal(amount: number) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  takeDamage(amount: number, fromX: number, fromY: number): boolean {
    if (this.isDead || this.isInvulnerable) return false;

    this.hp = Math.max(0, this.hp - amount);
    this.invulnerableUntil = this.scene.time.now + 900;
    if (this.hp <= 0) playDeath();
    else playPlayerHurt();

    const angle = Phaser.Math.Angle.Between(fromX, fromY, this.sprite.x, this.sprite.y);
    this.sprite.setVelocity(Math.cos(angle) * 160, Math.sin(angle) * 160);

    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0.25,
      duration: 80,
      yoyo: true,
      repeat: 5,
      onComplete: () => this.sprite.setAlpha(1),
    });

    return true;
  }

  rest() {
    this.hp = this.maxHp;
    this.invulnerableUntil = this.scene.time.now + 1500;
    this.sprite.setAlpha(1);
    this.sprite.setVelocity(0, 0);
  }

  private drawHeldItem(offsetX: number, offsetY: number, angle: number) {
    const graphics = this.heldItemGraphics;
    graphics.clear();
    graphics.setPosition(this.sprite.x + offsetX * PLAYER_SCALE, this.sprite.y + offsetY * PLAYER_SCALE);
    graphics.setRotation(Phaser.Math.DegToRad(this.heldItem === "shield" ? 0 : angle));
    graphics.setDepth(this.sprite.y + (this.heldItem === "axe" ? 3 : this.facing === "up" ? -1 : 2));

    switch (this.heldItem) {
      case "sword":
        graphics.lineStyle(2, 0x30393d);
        graphics.strokeTriangle(-3, -2, 3, -2, 0, -16);
        graphics.fillStyle(0xdce3dd).fillTriangle(-2, -3, 2, -3, 0, -15);
        graphics.fillStyle(0xffffff).fillTriangle(0, -5, 1, -5, 0, -13);
        graphics.lineStyle(3, 0xc5a94b).lineBetween(-5, 0, 5, 0);
        graphics.fillStyle(0x704126).fillRect(-1.5, 1, 3, 7);
        graphics.lineStyle(1, 0x50331f).lineBetween(-1, 2, 1, 3);
        graphics.lineBetween(-1, 4, 1, 5);
        graphics.fillStyle(0xd7b56d).fillCircle(0, 9, 2);
        break;
      case "axe":
        graphics.lineStyle(5, 0x50331f).lineBetween(0, 7, 0, -12);
        graphics.lineStyle(2, 0xc28b52).lineBetween(0, 6, 0, -11);
        graphics.lineStyle(1, 0x30393d).strokeTriangle(-3, -9, 9, -15, 8, -4);
        graphics.fillStyle(0x788b91).fillTriangle(-3, -9, 9, -15, 8, -4);
        graphics.fillStyle(0xd7e0e0).fillTriangle(5, -12, 9, -15, 8, -4);
        graphics.fillStyle(0x50331f).fillRect(-2, 4, 4, 3);
        break;
      case "fishingRod":
        graphics.lineStyle(3, 0x50331f).lineBetween(0, 6, 1, -17);
        graphics.lineStyle(1, 0xc28b52).lineBetween(0, 5, 1, -16);
        graphics.fillStyle(0x704126).fillRect(-2, 3, 4, 5);
        graphics.lineStyle(1, 0xd9d3be).lineBetween(1, -17, 5, -7);
        graphics.lineStyle(1, 0xd9d3be).lineBetween(5, -7, 5, -2);
        graphics.fillStyle(0xe8564f).fillEllipse(5, -1, 3, 5);
        graphics.fillStyle(0xf4eee0).fillRect(4, -2, 2, 1);
        break;
      case "bow":
        graphics.lineStyle(5, 0x50331f);
        graphics.lineBetween(-1, -14, 4, -11);
        graphics.lineBetween(4, -11, 8, -6);
        graphics.lineBetween(8, -6, 9, 0);
        graphics.lineBetween(9, 0, 8, 6);
        graphics.lineBetween(8, 6, 4, 11);
        graphics.lineBetween(4, 11, -1, 14);
        graphics.lineStyle(2, 0xa66b3c);
        graphics.lineBetween(-1, -14, 4, -11);
        graphics.lineBetween(4, -11, 8, -6);
        graphics.lineBetween(8, -6, 9, 0);
        graphics.lineBetween(9, 0, 8, 6);
        graphics.lineBetween(8, 6, 4, 11);
        graphics.lineBetween(4, 11, -1, 14);
        graphics.lineStyle(1, 0xf0d49a).lineBetween(-1, -14, -1, 14);
        graphics.lineStyle(2, 0xdce3dd).lineBetween(-2, 0, 10, 0);
        graphics.fillStyle(0xdce3dd).fillTriangle(10, 0, 7, -2, 7, 2);
        graphics.fillStyle(0x9a6037).fillRect(-2, -3, 4, 6);
        break;
      case "shield":
        graphics.fillStyle(0x315d7b).fillRect(-5, -6, 10, 8);
        graphics.fillTriangle(-5, 2, 5, 2, 0, 8);
        graphics.lineStyle(1, 0xe3c979).strokeRect(-5, -6, 10, 8);
        graphics.fillStyle(0xe3c979).fillRect(-1, -5, 2, 10);
        break;
      case "armor":
        graphics.fillStyle(0x7993a1).fillRect(-2, -5, 10, 10);
        graphics.lineStyle(1, 0xdce3dd).strokeRect(-2, -5, 10, 10);
        graphics.fillStyle(0x526d7a).fillRect(1, -3, 4, 6);
        break;
      case "food":
        graphics.fillStyle(0xd94a45).fillCircle(3, 0, 5);
        graphics.fillStyle(0x69a94d).fillRect(2, -7, 4, 2);
        break;
      case "fish":
        graphics.fillStyle(0x63b9d6).fillEllipse(3, 0, 10, 6);
        graphics.fillTriangle(-3, 0, -8, -4, -8, 4);
        graphics.fillStyle(0x18333a).fillCircle(6, -1, 1);
        break;
      case "wood":
        graphics.fillStyle(0x885230).fillRect(-4, -3, 12, 6);
        graphics.fillStyle(0xc28b52).fillCircle(8, 0, 3);
        graphics.lineStyle(1, 0x704126).strokeCircle(8, 0, 2);
        break;
      case "rock":
        graphics.fillStyle(0x555d5d).fillEllipse(1, 0, 11, 9);
        graphics.fillStyle(0xa6ad9e).fillEllipse(2, -2, 5, 3);
        break;
      case "bonfire":
        graphics.fillStyle(0x80502e).fillRect(-5, 3, 12, 2);
        graphics.fillStyle(0xe97832).fillTriangle(1, 3, 3, -7, 7, 3);
        graphics.fillStyle(0xffd85a).fillTriangle(2, 3, 4, -3, 6, 3);
        break;
      default:
        graphics.fillStyle(0xffffff).fillCircle(0, 0, 1);
    }
  }

  private updateHeldItemVisibility() {
    this.heldItemGraphics.setVisible(
      this.heldItem !== "armor" && !(this.heldItem === "shield" && this.shieldRaised),
    );
  }

  private drawWornArmor() {
    if (!this.wearingArmor) return;

    const graphics = this.armorGraphics;
    graphics.clear();
    graphics.setPosition(this.sprite.x, this.sprite.y);
    graphics.setDepth(this.sprite.y + 1);
    graphics.fillStyle(0x526d7a).fillRect(-6, 1, 12, 3);
    graphics.fillStyle(0x9aafb4).fillRect(-4, 3, 8, 6);
    graphics.lineStyle(1, 0xdce3dd).strokeRect(-4, 3, 8, 6);
    graphics.fillStyle(0x526d7a).fillRect(-1, 3, 2, 6);
    graphics.fillStyle(0xc5a94b).fillRect(-4, 9, 8, 1);
  }

  private drawShield() {
    if (!this.shieldRaised) return;

    const offsets: Record<Facing, { x: number; y: number }> = {
      up: { x: 0, y: -7 },
      down: { x: 0, y: 7 },
      left: { x: -7, y: 1 },
      right: { x: 7, y: 1 },
    };
    const offset = offsets[this.facing];
    const graphics = this.shieldGraphics;
    graphics.clear();
    graphics.setPosition(
      this.sprite.x + offset.x * PLAYER_SCALE,
      this.sprite.y + offset.y * PLAYER_SCALE,
    );
    graphics.setDepth(this.sprite.y + (this.facing === "up" ? -1 : 3));
    graphics.fillStyle(0x315d7b).fillRect(-5, -6, 10, 8);
    graphics.fillTriangle(-5, 2, 5, 2, 0, 8);
    graphics.lineStyle(1, 0xe3c979).strokeRect(-5, -6, 10, 8);
    graphics.fillStyle(0xe3c979).fillRect(-1, -5, 2, 10);
  }

}
