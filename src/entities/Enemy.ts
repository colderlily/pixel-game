import Phaser from "phaser";
import { playHit, playEnemyDeath } from "../sound";

export type EnemyKind = "slime" | "crab" | "mushroom";

const ENEMY_FRAMES: Record<EnemyKind, number> = {
  slime: 108,
  crab: 110,
  mushroom: 123,
};

interface EnemyStats {
  maxHp: number;
  speed: number;
  chaseRange: number;
}

// Slimes are squishy and lazy; crabs are tanky but slow; mushrooms are
// fragile but notice (and close on) the player from much further away.
const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  slime: { maxHp: 2, speed: 28, chaseRange: 55 },
  crab: { maxHp: 4, speed: 30, chaseRange: 70 },
  mushroom: { maxHp: 2, speed: 48, chaseRange: 95 },
};

const WANDER_RADIUS = 30;

export class Enemy {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  readonly kind: EnemyKind;
  readonly maxHp: number;
  hp: number;
  dead = false;

  private scene: Phaser.Scene;
  private speed: number;
  private chaseRange: number;
  private invulnerableUntil = 0;
  private wanderTarget: Phaser.Math.Vector2;
  private wanderTimer = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: EnemyKind) {
    this.scene = scene;
    this.kind = kind;
    const stats = ENEMY_STATS[kind];
    this.maxHp = stats.maxHp;
    this.hp = this.maxHp;
    this.speed = stats.speed;
    this.chaseRange = stats.chaseRange;

    this.sprite = scene.physics.add.sprite(x, y, "tiny-dungeon", ENEMY_FRAMES[kind]);
    this.sprite.setCollideWorldBounds(true);
    this.sprite.setSize(10, 10);
    this.sprite.setOffset(3, 5);
    this.sprite.setData("enemy", this);
    this.wanderTarget = new Phaser.Math.Vector2(x, y);
  }

  update(delta: number, playerX: number, playerY: number) {
    if (this.dead) return;

    const distToPlayer = Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, playerX, playerY);
    let vx = 0;
    let vy = 0;

    if (distToPlayer < this.chaseRange) {
      const angle = Phaser.Math.Angle.Between(this.sprite.x, this.sprite.y, playerX, playerY);
      vx = Math.cos(angle) * this.speed;
      vy = Math.sin(angle) * this.speed;
    } else {
      this.wanderTimer -= delta;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = Phaser.Math.Between(1200, 2600);
        const angle = Math.random() * Math.PI * 2;
        this.wanderTarget.set(
          this.sprite.x + Math.cos(angle) * WANDER_RADIUS,
          this.sprite.y + Math.sin(angle) * WANDER_RADIUS,
        );
      }
      const wanderDist = Phaser.Math.Distance.Between(
        this.sprite.x,
        this.sprite.y,
        this.wanderTarget.x,
        this.wanderTarget.y,
      );
      if (wanderDist > 4) {
        const angle = Phaser.Math.Angle.Between(this.sprite.x, this.sprite.y, this.wanderTarget.x, this.wanderTarget.y);
        vx = Math.cos(angle) * this.speed * 0.4;
        vy = Math.sin(angle) * this.speed * 0.4;
      }
    }

    this.sprite.setVelocity(vx, vy);
    if (vx < 0) this.sprite.setFlipX(true);
    else if (vx > 0) this.sprite.setFlipX(false);
    this.sprite.setDepth(this.sprite.y);
  }

  get isInvulnerable() {
    return this.scene.time.now < this.invulnerableUntil;
  }

  takeDamage(amount: number, fromX: number, fromY: number): boolean {
    if (this.dead || this.isInvulnerable) return false;

    this.hp -= amount;
    this.invulnerableUntil = this.scene.time.now + 300;

    const angle = Phaser.Math.Angle.Between(fromX, fromY, this.sprite.x, this.sprite.y);
    this.sprite.setVelocity(Math.cos(angle) * 140, Math.sin(angle) * 140);

    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0.2,
      duration: 60,
      yoyo: true,
      repeat: 2,
      onComplete: () => this.sprite.setAlpha(1),
    });

    if (this.hp <= 0) this.die();
    else playHit();
    return true;
  }

  private die() {
    this.dead = true;
    playEnemyDeath();
    if (this.sprite.body) this.sprite.body.enable = false;
    this.scene.tweens.add({
      targets: this.sprite,
      scale: 0,
      alpha: 0,
      duration: 200,
      onComplete: () => this.sprite.destroy(),
    });
  }
}
