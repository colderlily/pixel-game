import Phaser from "phaser";
import { playPlayerHurt, playDeath } from "../sound";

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
  private swordSprite: Phaser.GameObjects.Image;
  private pointerAttackRequested = false;

  private readonly onPointerDown = () => {
    this.pointerAttackRequested = true;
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
    this.swordSprite = scene.add.image(x, y, "tiny-dungeon", 104).setScale(0.7);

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

  /** Returns whether an attack input was just pressed this frame. */
  update(delta: number): { attacking: boolean } {
    if (this.isDead) {
      this.sprite.setVelocity(0, 0);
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
      this.sprite.setScale(1 - squash * 0.5, 1 + squash);
      this.sprite.setAngle(waddle);
    } else {
      this.walkTime = 0;
      this.sprite.setScale(1, 1);
      this.sprite.setAngle(0);
    }

    this.sprite.setDepth(this.sprite.y);
    const swordDirections: Record<Facing, { dx: number; dy: number; angle: number }> = {
      up: { dx: 0, dy: -9, angle: 0 },
      down: { dx: 0, dy: 9, angle: 180 },
      left: { dx: -9, dy: 0, angle: -90 },
      right: { dx: 9, dy: 0, angle: 90 },
    };
    const sword = swordDirections[this.facing];
    this.swordSprite
      .setPosition(this.sprite.x + sword.dx, this.sprite.y + sword.dy)
      .setAngle(sword.angle)
      .setDepth(this.sprite.y + 2);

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

}
