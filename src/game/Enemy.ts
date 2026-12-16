import type * as THREE from "three";
import { randomBetween } from "../core/rng";
import { buildEnemy, type EnemyKindModel } from "../render/models";
import { playEnemyDeath, playHit } from "../sound";
import type { Collision } from "./collision";

export type EnemyKind = EnemyKindModel;

interface EnemyStats {
  maxHp: number;
  speed: number;
  chaseRange: number;
}

// Slimes are squishy and lazy; crabs are tanky but slow; mushrooms are
// fragile but notice (and close on) the player from much further away.
const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  slime: { maxHp: 2, speed: 1.75, chaseRange: 3.4 },
  crab: { maxHp: 4, speed: 1.9, chaseRange: 4.4 },
  mushroom: { maxHp: 2, speed: 3, chaseRange: 5.9 },
};

const WANDER_RADIUS = 1.9;
const RADIUS = 0.3;

export class Enemy {
  readonly kind: EnemyKind;
  readonly root: THREE.Group;
  private body: THREE.Group;
  pos: { x: number; z: number };
  hp: number;
  dead = false;
  /** True once the death animation has finished and it can be removed. */
  gone = false;

  private speed: number;
  private chaseRange: number;
  private invulnerableUntil = 0;
  private flashUntil = 0;
  private knock = { x: 0, z: 0 };
  private wanderTarget: { x: number; z: number };
  private wanderTimer = 0;
  private phase = Math.random() * 10;
  private deathT = 0;

  constructor(x: number, z: number, kind: EnemyKind) {
    this.kind = kind;
    const stats = ENEMY_STATS[kind];
    this.hp = stats.maxHp;
    this.speed = stats.speed;
    this.chaseRange = stats.chaseRange;
    this.pos = { x, z };
    this.wanderTarget = { x, z };
    const model = buildEnemy(kind);
    this.root = model.root;
    this.body = model.body;
    this.root.position.set(x, 0, z);
  }

  update(dt: number, now: number, playerX: number, playerZ: number, collision: Collision) {
    if (this.dead) {
      this.deathT += dt / 0.25;
      this.root.scale.setScalar(Math.max(0.001, 1 - this.deathT));
      if (this.deathT >= 1) this.gone = true;
      return;
    }

    let vx = 0;
    let vz = 0;
    const dx = playerX - this.pos.x;
    const dz = playerZ - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < this.chaseRange && dist > 0.01) {
      vx = (dx / dist) * this.speed;
      vz = (dz / dist) * this.speed;
    } else {
      this.wanderTimer -= dt * 1000;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = randomBetween(1200, 2600);
        const angle = Math.random() * Math.PI * 2;
        this.wanderTarget = {
          x: this.pos.x + Math.cos(angle) * WANDER_RADIUS,
          z: this.pos.z + Math.sin(angle) * WANDER_RADIUS,
        };
      }
      const wx = this.wanderTarget.x - this.pos.x;
      const wz = this.wanderTarget.z - this.pos.z;
      const wd = Math.hypot(wx, wz);
      if (wd > 0.25) {
        vx = (wx / wd) * this.speed * 0.4;
        vz = (wz / wd) * this.speed * 0.4;
      }
    }

    collision.move(this.pos, (vx + this.knock.x) * dt, (vz + this.knock.z) * dt, RADIUS);
    const decay = Math.exp(-dt * 9);
    this.knock.x *= decay;
    this.knock.z *= decay;

    const moving = Math.hypot(vx, vz) > 0.05;
    if (moving) this.root.rotation.y = Math.atan2(vx, vz);
    this.phase += dt * (moving ? 9 : 3);
    this.animate();
    this.root.position.set(this.pos.x, 0, this.pos.z);
    this.root.visible = now >= this.flashUntil || Math.floor(now / 60) % 2 === 0;
  }

  private animate() {
    const k = Math.abs(Math.sin(this.phase));
    if (this.kind === "slime") {
      this.body.scale.set(0.8 * (1 + (1 - k) * 0.12), 0.8 * (0.88 + k * 0.2), 0.8 * (1 + (1 - k) * 0.12));
      this.body.position.y = k * 0.12;
    } else if (this.kind === "crab") {
      this.body.position.y = k * 0.04;
      this.body.rotation.z = Math.sin(this.phase) * 0.08;
    } else {
      this.body.position.y = k * 0.18;
    }
  }

  isInvulnerable(now: number) {
    return now < this.invulnerableUntil;
  }

  takeDamage(amount: number, fromX: number, fromZ: number, now: number): boolean {
    if (this.dead || this.isInvulnerable(now)) return false;
    this.hp -= amount;
    this.invulnerableUntil = now + 300;
    this.flashUntil = now + 300;
    const dx = this.pos.x - fromX;
    const dz = this.pos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    this.knock.x = (dx / len) * 8;
    this.knock.z = (dz / len) * 8;
    if (this.hp <= 0) {
      this.dead = true;
      playEnemyDeath();
    } else {
      playHit();
    }
    return true;
  }
}
