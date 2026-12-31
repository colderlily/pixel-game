import * as THREE from "three";
import { randomBetween } from "../core/rng";
import { buildEnemy, type EnemyKindModel } from "../render/models";
import { playEnemyDeath, playHit } from "../sound";
import type { Collision } from "./collision";

export type EnemyKind = EnemyKindModel;

interface EnemyStats {
  maxHp: number;
  speed: number;
  chaseRange: number;
  /** Hearts lost when it touches the player. */
  damage: number;
  /** How close it has to get to hurt the player. */
  reach: number;
}

// Goblins are the everyday pest; skeletons take more hits; spiders are
// fragile but spot (and rush) the player from far away. Orc brutes and
// wraiths only appear once the Elder's quest is done.
const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  goblin: { maxHp: 2, speed: 2.1, chaseRange: 4 },
  skeleton: { maxHp: 3, speed: 1.9, chaseRange: 4.6 },
  spider: { maxHp: 2, speed: 3.1, chaseRange: 6 },
  orc: { maxHp: 5, speed: 1.7, chaseRange: 5, damage: 1, reach: 1.05 },
  wraith: { maxHp: 4, speed: 3.4, chaseRange: 7.5, damage: 1, reach: 0.85 },
} as Record<EnemyKind, EnemyStats>;
for (const stats of Object.values(ENEMY_STATS)) {
  stats.damage ??= 0.5;
  stats.reach ??= 0.8;
}

/** How tough monsters are: it goes up with your level (set by the game). */
let monsterLevel = 1;
export function setMonsterLevel(level: number) {
  monsterLevel = Math.max(1, level);
}

/** Monsters that only roam once the Elder's quest is complete. */
export const ELITE_KINDS: EnemyKind[] = ["orc", "wraith"];
export const BASIC_KINDS: EnemyKind[] = ["goblin", "skeleton", "spider"];

const WANDER_RADIUS = 1.9;
const RADIUS = 0.3;

/** How long a skeleton burns in the sun before it crumbles. */
const BURN_MS = 2500;

export class Enemy {
  readonly kind: EnemyKind;
  readonly root: THREE.Group;
  private body: THREE.Group;
  private legs: THREE.Group[];
  private arms: THREE.Group[];
  damage: number;
  reach: number;
  readonly elite: boolean;
  pos: { x: number; z: number };
  hp: number;
  dead = false;
  /** A dungeon boss: bigger and much tougher. */
  boss = false;
  /** For the giant bosses out in the world: which one it is (empty for everyone else). */
  worldBoss = "";
  bossName = "";
  /** Daytime: monsters hide away (not there, can't hurt you or be hit) until night. */
  asleep = false;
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
  /** Skeletons in sunlight: when the fire started (0 = not burning) and the flames on it. */
  private burnStart = 0;
  private igniteAt = 0;
  private flames?: THREE.Group;
  /** True if it burned up in the sun rather than being killed by the player. */
  burnedUp = false;
  // Smarter fighting: wind up, then lunge (spiders pounce); wraiths blink behind you.
  private attack: "none" | "windup" | "lunge" = "none";
  private attackUntil = 0;
  private nextAttackAt = 0;
  private lungeDir = { x: 0, z: 0 };
  private nextBlinkAt = 0;
  private noticed = false;
  private alert?: THREE.Sprite;
  private alertUntil = 0;
  private eyes: THREE.Mesh[] = [];
  /** True while it's winding up a big attack (so you know to dodge). */
  get windingUp() {
    return this.attack === "windup";
  }

  constructor(x: number, z: number, kind: EnemyKind) {
    this.kind = kind;
    const stats = ENEMY_STATS[kind];
    // Every level you go up, monsters get a fifth more health, and every 5 levels they hit half a heart harder.
    this.hp = Math.round(stats.maxHp * (1 + 0.2 * (monsterLevel - 1)));
    this.speed = stats.speed;
    this.chaseRange = stats.chaseRange;
    this.damage = stats.damage + 0.5 * Math.floor((monsterLevel - 1) / 5);
    this.reach = stats.reach;
    this.elite = ELITE_KINDS.includes(kind);
    this.pos = { x, z };
    this.wanderTarget = { x, z };
    const model = buildEnemy(kind);
    this.root = model.root;
    this.body = model.body;
    this.legs = model.legs;
    this.arms = model.arms;
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === "eye") {
        // Its own eye material, so only this monster's eyes blaze when it winds up.
        o.material = (o.material as THREE.Material).clone();
        this.eyes.push(o);
      }
    });
    this.root.position.set(x, 0, z);
  }

  /** A red "!" over its head when it spots you. */
  private showAlert(now: number) {
    if (!this.alert) {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const g = c.getContext("2d")!;
      g.font = "bold 54px sans-serif";
      g.textAlign = "center";
      g.lineWidth = 8;
      g.strokeStyle = "#ffffff";
      g.strokeText("!", 32, 52);
      g.fillStyle = "#ff2a2a";
      g.fillText("!", 32, 52);
      this.alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
      this.alert.scale.setScalar(0.55);
      this.alert.renderOrder = 999;
      this.root.add(this.alert);
    }
    this.alert.position.y = this.kind === "spider" ? 1.4 : this.kind === "orc" ? 2.4 : 2.0;
    this.alert.visible = true;
    this.alertUntil = now + 800;
  }

  /** Skeletons can't stand the sun: daylight sets them on fire, and they burn up. */
  get burnsInDaylight() {
    return this.kind === "skeleton";
  }

  get isBurning() {
    return this.burnStart > 0;
  }

  /** Call every frame with whether it is daytime. */
  sunlight(day: boolean, now: number) {
    if (!this.burnsInDaylight || this.dead) return;
    if (!day) {
      // Out of the sun (in the shade or after dark): the fire goes out.
      this.igniteAt = 0;
      if (this.burnStart) {
        this.burnStart = 0;
        if (this.flames) this.root.remove(this.flames);
        this.flames = undefined;
      }
      return;
    }
    if (this.burnStart) return;
    // Each one catches fire at a slightly different moment.
    if (!this.igniteAt) this.igniteAt = now + randomBetween(0, 4000);
    if (now >= this.igniteAt) this.ignite(now);
  }

  private ignite(now: number) {
    this.burnStart = now;
    const flames = new THREE.Group();
    const colors = [0xff5a1f, 0xff9a2a, 0xffd34a];
    for (let i = 0; i < 9; i++) {
      const size = 0.12 + Math.random() * 0.1;
      const flame = new THREE.Mesh(
        new THREE.BoxGeometry(size, size * 1.6, size),
        new THREE.MeshBasicMaterial({ color: colors[i % 3], transparent: true, opacity: 0.9 }),
      );
      flame.userData.base = { x: (Math.random() - 0.5) * 0.45, y: 0.2 + Math.random() * 0.9, z: (Math.random() - 0.5) * 0.35, speed: 4 + Math.random() * 4 };
      flames.add(flame);
    }
    this.root.add(flames);
    this.flames = flames;
  }

  private updateFlames(now: number) {
    if (!this.flames) return;
    const t = now / 1000;
    for (const child of this.flames.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      const b = child.userData.base;
      const rise = (t * b.speed * 0.25 + b.y) % 1;
      child.position.set(b.x + Math.sin(t * b.speed) * 0.04, 0.15 + rise * 1.1, b.z);
      child.scale.setScalar(1 - rise * 0.7);
    }
  }

  update(dt: number, now: number, playerX: number, playerZ: number, collision: Collision) {
    this.updateFlames(now);
    if (this.burnStart && !this.dead) {
      // Burning: flashes, staggers around slowly, then crumbles.
      this.flashUntil = now + 100;
      if (now - this.burnStart >= BURN_MS) {
        this.dead = true;
        this.burnedUp = true;
        playEnemyDeath();
      }
    }
    if (this.dead) {
      this.deathT += dt / 0.25;
      this.root.scale.setScalar(Math.max(0.001, 1 - this.deathT));
      if (this.deathT >= 1) this.gone = true;
      return;
    }

    let vx = 0;
    let vz = 0;
    const burnSlow = this.burnStart ? 0.45 : 1;
    const dx = playerX - this.pos.x;
    const dz = playerZ - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const chasing = dist < this.chaseRange && dist > 0.01 && !this.asleep;
    if (chasing && !this.noticed) {
      this.noticed = true;
      this.showAlert(now);
    } else if (!chasing && dist > this.chaseRange + 3) this.noticed = false;
    if (this.alert && now >= this.alertUntil) this.alert.visible = false;
    // Wraiths blink: they vanish and appear on the other side of you.
    if (chasing && this.kind === "wraith" && dist > 2.2 && now >= this.nextBlinkAt && this.attack === "none") {
      this.nextBlinkAt = now + 5000 + Math.random() * 3000;
      const bx = playerX + (dx / dist) * 1.5;
      const bz = playerZ + (dz / dist) * 1.5;
      if (this.nextBlinkAt > 0 && !collision.hits(bx, bz, RADIUS)) {
        this.pos.x = bx;
        this.pos.z = bz;
        this.flashUntil = now + 250;
      }
    }
    const fighter = this.kind !== "wraith" && !this.burnStart;
    if (this.attack === "windup") {
      // Getting ready: stops, faces you, eyes blazing... then goes for it.
      this.root.rotation.y = Math.atan2(dx, dz);
      if (now >= this.attackUntil) {
        this.attack = "lunge";
        const l = dist || 1;
        this.lungeDir = { x: dx / l, z: dz / l };
        this.attackUntil = now + (this.kind === "spider" ? 430 : 260);
      }
    } else if (this.attack === "lunge") {
      const burst = this.kind === "spider" ? 3.0 : this.kind === "orc" ? 3.6 : 3.3;
      vx = this.lungeDir.x * this.speed * burst;
      vz = this.lungeDir.z * this.speed * burst;
      if (now >= this.attackUntil) {
        this.attack = "none";
        this.nextAttackAt = now + (this.kind === "orc" ? 1900 : 1400) + Math.random() * 600;
      }
    } else if (chasing && fighter && now >= this.nextAttackAt && dist < (this.kind === "spider" ? 3.6 : 2.0)) {
      this.attack = "windup";
      this.attackUntil = now + (this.kind === "orc" ? 600 : this.kind === "spider" ? 380 : 450);
    } else if (chasing) {
      vx = (dx / dist) * this.speed * burnSlow;
      vz = (dz / dist) * this.speed * burnSlow;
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
    this.animate(moving, dist < 1.6);
    // Eyes blaze during a wind-up; a spider's pounce goes up in an arc.
    const blaze = this.attack === "windup";
    for (const e of this.eyes) {
      (e.material as THREE.MeshStandardMaterial).emissiveIntensity = blaze ? 6 : 2.2;
      e.scale.setScalar(blaze ? 1.5 : 1);
    }
    let hop = 0;
    if (this.attack === "lunge" && this.kind === "spider") hop = Math.sin((1 - (this.attackUntil - now) / 430) * Math.PI) * 0.9;
    this.root.position.set(this.pos.x, hop, this.pos.z);
    this.root.visible = this.burnStart > 0 || now >= this.flashUntil || Math.floor(now / 60) % 2 === 0;
  }

  private animate(moving: boolean, close: boolean) {
    const swing = Math.sin(this.phase) * (moving ? 0.7 : 0.08);
    if (this.kind === "spider" && this.attack !== "none") {
      // Crouching to pounce, then legs out wide in the air.
      const wind = this.attack === "windup";
      this.legs.forEach((leg) => (leg.rotation.x = wind ? 0.25 : -0.3));
      this.body.position.y = wind ? -0.08 : 0;
      return;
    }
    if (this.kind === "spider") {
      // Legs scuttle in alternating sets.
      this.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(this.phase * 1.6 + (i % 2) * Math.PI) * (moving ? 0.35 : 0.05)));
      this.body.position.y = Math.abs(Math.sin(this.phase * 1.6)) * 0.04;
      return;
    }
    if (this.kind === "wraith") {
      this.body.position.y = 0.35 + Math.sin(this.phase * 0.5) * 0.12;
      this.arms.forEach((arm, i) => (arm.rotation.x = -1.2 + Math.sin(this.phase * 0.7 + i) * 0.25));
      return;
    }
    this.legs.forEach((leg, i) => (leg.rotation.x = i % 2 ? -swing : swing));
    this.body.position.y = Math.abs(Math.sin(this.phase)) * (moving ? 0.05 : 0.01) + Math.sin(this.phase * 0.4) * 0.008;
    const [weapon, off] = this.arms;
    if (this.attack === "windup") {
      // Rearing back with the weapon high over its head.
      this.body.rotation.x = -0.25;
      if (weapon) weapon.rotation.x = -2.9;
      if (off) off.rotation.x = -0.8;
      return;
    }
    if (this.attack === "lunge") {
      // The big swing comes down.
      this.body.rotation.x = 0.3;
      if (weapon) weapon.rotation.x = -0.2;
      if (off) off.rotation.x = 0.4;
      return;
    }
    this.body.rotation.x = 0;
    // Weapon arm: raised and chopping when near the player, otherwise swinging with the walk.
    if (weapon) weapon.rotation.x = close ? -1.6 + Math.sin(this.phase * 1.4) * 0.9 : -0.3 + swing * 0.6;
    if (off) off.rotation.x = -swing * 0.8;
  }

  isInvulnerable(now: number) {
    return now < this.invulnerableUntil;
  }

  /** A rare night-time giant: bigger, tougher, and it drops more. */
  giant = false;
  /** One of the Shadow King's minions. */
  shadow = false;
  /** Part of a monster invasion: awake day and night, and comes after you from far away. */
  invader = false;
  enrage() {
    this.invader = true;
    this.chaseRange = 60;
  }
  /** A fire imp from the volcano: glowing red-hot, and awake day and night. */
  fiery = false;
  makeFiery() {
    this.fiery = true;
    this.speed *= 1.15;
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
      if (!m || !("color" in m) || mesh.name === "eye") return;
      const hot = m.clone();
      hot.color = m.color.clone().lerp(new THREE.Color(0xff4a1a), 0.6);
      if ("emissive" in hot) {
        hot.emissive = new THREE.Color(0xff3a00);
        hot.emissiveIntensity = 0.45;
      }
      mesh.material = hot;
    });
  }
  makeGiant() {
    this.giant = true;
    this.hp *= 3;
    this.damage += 0.5;
    this.reach *= 1.4;
    this.root.scale.multiplyScalar(1.6);
  }

  /** Dark purple and glowing: the Shadow King and his minions. */
  shadowify() {
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
      if (!m || !("color" in m)) return;
      const dark = m.clone();
      dark.color = m.color.clone().lerp(new THREE.Color(0x2a0f45), 0.7);
      if ("emissive" in dark) {
        dark.emissive = new THREE.Color(0x6a2aff);
        dark.emissiveIntensity = 0.35;
      }
      mesh.material = dark;
    });
  }

  /** Turn this monster into a dungeon boss with this much health. */
  makeBoss(hp: number) {
    this.boss = true;
    this.hp = hp;
    this.root.scale.setScalar(1.6);
  }

  /** Turn this monster into one of the giant world bosses: huge, tough, hits hard and sees you from far away. */
  makeWorldBoss(id: string, name: string, hp: number) {
    this.makeBoss(hp);
    this.worldBoss = id;
    this.bossName = name;
    this.root.scale.setScalar(2.6);
    this.reach *= 2;
    this.damage += 1;
    this.chaseRange = 10;
    this.speed *= 0.85;
  }

  takeDamage(amount: number, fromX: number, fromZ: number, now: number): boolean {
    if (this.dead || this.asleep || this.isInvulnerable(now)) return false;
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
