import * as THREE from "three";
import { randomBetween, randomFloat, randomPick } from "../core/rng";
import { animateWalk, buildFish, buildItem, buildPerson, dressForSeason, ISLAND_SPECIES, type PersonRig } from "../render/models";
import { SEASON } from "../seasons";
import { boxMesh } from "../render/voxel";
import {
  defaultNpcLines,
  defaultNpcName,
  islandAt,
  POND_CENTER,
  type NpcActivity,
  type NpcDef,
  type SideQuestKey,
} from "../world/layout";
import type { Collision } from "./collision";

const WALK_SPEED = 1.6;
const HOME_RADIUS = 7;
const POND_SURFACE = -0.16;

interface FishingState {
  bobber: THREE.Group;
  bobberX: number;
  bobberZ: number;
  line: THREE.Line;
  rings: THREE.Mesh[];
  rodTip: THREE.Object3D;
  nextBite: number;
  biteUntil: number;
}

interface FlyingFish {
  mesh: THREE.Group;
  fromX: number;
  fromZ: number;
  start: number;
}

export class Npc {
  readonly rig: PersonRig;
  readonly name: string;
  /** Who they are, for remembering how good friends you are (names can repeat). */
  readonly id: string;
  readonly lines: string[];
  readonly activity: NpcActivity;
  readonly questId?: SideQuestKey;
  pos: { x: number; z: number };
  private home: { x: number; z: number };
  private fishAt?: { x: number; y: number };
  private velocity = { x: 0, z: 0 };
  private nextMove: number;
  private walkPhase = Math.random() * 6;
  private walkAmount = 0;
  private fishing?: FishingState;
  private flying: FlyingFish[] = [];
  private tool?: THREE.Object3D;
  private group: THREE.Group;
  private onCatch: (npc: Npc) => void;
  /** Off visiting somewhere (like the festival) until this time. */
  private visit?: { x: number; z: number; until: number };
  /** Fun little moves: a wave, a hop or a twirl. */
  private emote?: { kind: "wave" | "hop" | "spin"; start: number; until: number };
  private speed = WALK_SPEED * randomFloat(0.85, 1.3);
  /** Swung at: flinch (arms up, hop back), then maybe run off scared. */
  private reaction?: { start: number; until: number; awayX: number; awayZ: number; flee: boolean };
  private spooks = 0;
  private lastSpook = 0;
  /** You swung your sword at them! Returns how many times in a row (so they get crosser). */
  react(fromX: number, fromZ: number, now: number): number {
    if (this.reaction && now < this.reaction.start + 500) return this.spooks;
    this.spooks = now - this.lastSpook < 6000 ? this.spooks + 1 : 1;
    this.lastSpook = now;
    const dx = this.pos.x - fromX;
    const dz = this.pos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    const flee = this.spooks >= 3 && this.activity === "wander";
    this.reaction = { start: now, until: now + (flee ? 3200 : 900), awayX: dx / len, awayZ: dz / len, flee };
    this.emote = undefined;
    return this.spooks;
  }
  get reacting() {
    return !!this.reaction;
  }

  /** The flinch: returns true while it's happening (so normal walking waits). */
  private updateReaction(dt: number, now: number, collision: Collision): boolean {
    const r = this.reaction;
    if (!r) return false;
    const t = now - r.start;
    if (now >= r.until) {
      this.reaction = undefined;
      this.rig.armL.rotation.set(0, 0, 0);
      this.rig.armR.rotation.set(0, 0, 0);
      this.rig.body.rotation.x = 0;
      this.hopY = 0;
      this.nextMove = now + 300;
      return false;
    }
    const mobile = this.activity === "wander";
    if (t < 450) {
      // Startled! A little jump back, leaning away, arms up over the head.
      const k = t / 450;
      this.hopY = Math.sin(k * Math.PI) * 0.28;
      if (mobile) collision.move(this.pos, r.awayX * 3.2 * dt, r.awayZ * 3.2 * dt, 0.25);
      this.rig.root.rotation.y = Math.atan2(-r.awayX, -r.awayZ); // still looking at you
      this.rig.body.rotation.x = -0.25;
      this.rig.armL.rotation.set(-2.5, 0, 0.5);
      this.rig.armR.rotation.set(-2.5, 0, -0.5);
    } else if (r.flee && mobile) {
      // "AAAH!" Running away with arms waving.
      this.hopY = 0;
      this.rig.body.rotation.x = 0.2;
      collision.move(this.pos, r.awayX * 4.2 * dt, r.awayZ * 4.2 * dt, 0.25);
      this.rig.root.rotation.y = Math.atan2(r.awayX, r.awayZ);
      this.walkPhase += dt * 16;
      animateWalk(this.rig, this.walkPhase, 1);
      this.rig.armL.rotation.set(-2.6 + Math.sin(now / 70) * 0.5, 0, 0.4);
      this.rig.armR.rotation.set(-2.6 - Math.sin(now / 70) * 0.5, 0, -0.4);
    } else {
      // Arms come down, a cross little shake of the fists.
      this.hopY = 0;
      this.rig.body.rotation.x = 0;
      this.rig.armL.rotation.set(-1.2 + Math.sin(now / 60) * 0.3, 0, 0.2);
      this.rig.armR.rotation.set(-1.2 - Math.sin(now / 60) * 0.3, 0, -0.2);
    }
    return true;
  }

  /** At the festival: cheers and dances more. */
  festive = false;
  get canVisit() {
    return this.activity === "wander" && !this.questId && !this.visit && !this.festive;
  }
  get visiting() {
    return !!this.visit;
  }
  /** Walk over to (x, z) and hang around there for a while, then go home. */
  /** A friend hanging out with you: walk after this spot (set every frame), or undefined to go home. */
  follow?: { x: number; z: number; speed: number };
  /** Talking with you: they stand still and look at you. */
  talking = false;

  goVisit(x: number, z: number, until: number) {
    this.visit = { x, z, until };
    this.nextMove = 0;
  }

  constructor(def: NpcDef, group: THREE.Group, now: number, onCatch: (npc: Npc) => void) {
    this.group = group;
    this.onCatch = onCatch;
    // Some regions are home to animal folk instead of people.
    const species = ISLAND_SPECIES[islandAt(def.x + 0.5, def.y + 0.5)?.id ?? ""] ?? "human";
    this.rig = buildPerson(def.look, species, Math.floor(def.x * 7 + def.y * 13));
    dressForSeason(this.rig, def.look);
    this.name = def.name ?? defaultNpcName(def.look);
    this.activity = def.activity ?? "wander";
    this.questId = def.questId;
    this.fishAt = def.fishAt;
    this.lines =
      def.lines ??
      (this.activity === "shopkeeper"
        ? ["Welcome to the Greenmeadow market!", "Press E to buy food or F to sell a fish."]
        : this.activity === "fishing"
          ? ["The fish are biting today!", "Grab a rod and try the pond yourself."]
          : this.activity === "chopping"
            ? ["I am practicing on this log.", "Don't worry, I never chop the village trees."]
            : defaultNpcLines(def.look));
    // Everyone has something to say about the season.
    if (SEASON) this.lines = [...this.lines, SEASON.hello];
    this.pos = { x: def.x, z: def.y };
    this.id = `${def.name}@${Math.round(def.x)},${Math.round(def.y)}`;
    this.home = { x: def.x, z: def.y };
    this.nextMove = this.activity === "wander" ? now + randomBetween(500, 2500) : Infinity;
    group.add(this.rig.root);

    if (this.activity === "fishing") this.setUpFishing(now);
    else if (this.activity === "chopping") {
      this.tool = buildItem("axe");
      this.tool.rotation.x = Math.PI / 2;
      this.rig.hand.add(this.tool);
      const log = new THREE.Group();
      const trunk = boxMesh(1.1, 0.42, 0.42, 0x75492d, 0, 0, 0);
      trunk.rotation.y = Math.PI / 2;
      log.add(trunk);
      log.add(boxMesh(0.36, 0.05, 0.36, 0xc28b52, 0, 0.42, 0));
      log.position.set(this.pos.x, 0, this.pos.z + 0.8);
      group.add(log);
      this.rig.root.rotation.y = 0;
    } else if (this.name === "Miner Dell") {
      this.tool = buildItem("pickaxe");
      this.tool.rotation.x = Math.PI / 2;
      this.rig.hand.add(this.tool);
    }
    this.sync();
  }

  private setUpFishing(now: number) {
    // Face the middle of the pond (or their own fishing spot) and cast a line toward it.
    const target = this.fishAt ?? POND_CENTER;
    const surface = this.fishAt ? -0.3 : POND_SURFACE;
    const dx = target.x - this.pos.x;
    const dz = target.y - this.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    this.rig.root.rotation.y = Math.atan2(dx, dz);
    const rod = buildItem("fishingRod");
    rod.rotation.x = Math.PI / 2 - 0.75;
    const rodTip = new THREE.Object3D();
    rodTip.position.set(0, 1.6, 0);
    rod.add(rodTip);
    this.rig.hand.add(rod);
    this.rig.armR.rotation.x = -0.9;

    const bobberX = this.pos.x + (dx / len) * 2.2;
    const bobberZ = this.pos.z + (dz / len) * 2.2;
    const bobber = new THREE.Group();
    bobber.add(boxMesh(0.16, 0.08, 0.16, 0xd9342b, 0, 0, 0));
    bobber.add(boxMesh(0.16, 0.08, 0.16, 0xffffff, 0, 0.08, 0));
    bobber.position.set(bobberX, surface, bobberZ);
    this.group.add(bobber);

    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xe8e2cc }),
    );
    line.frustumCulled = false;
    this.group.add(line);

    const rings = [0, 1].map(() => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1, 24),
        new THREE.MeshBasicMaterial({ color: 0xd6f0f2, transparent: true, opacity: 0, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(bobberX, surface + 0.01, bobberZ);
      this.group.add(ring);
      return ring;
    });
    // Someone just pretending to fish never gets a bite.
    const nextBite = this.fishAt ? Infinity : now + randomBetween(2500, 7000);
    this.fishing = { bobber, bobberX, bobberZ, line, rings, rodTip, nextBite, biteUntil: nextBite + 1300 };
  }

  update(dt: number, now: number, collision: Collision) {
    if (this.updateReaction(dt, now, collision)) {
      this.updateFlyingFish(now);
      this.sync();
      return;
    }
    if (this.activity === "wander") this.wander(dt, now, collision);
    else if (this.activity === "fishing") this.updateFishing(now);
    else if (this.activity === "chopping") {
      const k = Math.max(0, Math.sin(now / 240));
      this.rig.armR.rotation.x = -0.4 - k * 2.2;
    } else if (this.cheering) {
      // A fan on the bleachers: jumping up and down with both arms in the air.
      const k = (now + this.speed * 997) / 260;
      this.hopY = Math.abs(Math.sin(k)) * 0.3;
      this.rig.armR.rotation.x = -2.8 + Math.sin(k * 2) * 0.3;
      this.rig.armL.rotation.x = -2.8 - Math.sin(k * 2) * 0.3;
    } else if (this.activity === "idle" && this.seatY) {
      this.hopY = 0;
      this.rig.armR.rotation.x = 0;
      this.rig.armL.rotation.x = 0;
    } else if (this.tool) {
      // Miner Dell taps the rock with his pickaxe now and then.
      const k = Math.max(0, Math.sin(now / 420));
      this.rig.armR.rotation.x = -0.4 - k * 1.6;
    }
    this.updateFlyingFish(now);
    this.sync();
  }

  private wander(dt: number, now: number, collision: Collision) {
    if (this.visit && now >= this.visit.until) this.visit = undefined;
    const home = this.visit ?? this.home;
    const radius = this.visit ? 4 : HOME_RADIUS;
    let blocked = false;
    if (this.follow) {
      // Hanging out with you: keep up, and stop close by.
      const dx = this.follow.x - this.pos.x;
      const dz = this.follow.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const v = Math.min(this.follow.speed, d * 2.5);
      this.velocity = d > 1.8 ? { x: (dx / d) * v, z: (dz / d) * v } : { x: 0, z: 0 };
      this.emote = undefined;
      this.nextMove = now + 250;
    }
    if (this.talking) {
      this.velocity = { x: 0, z: 0 };
      this.emote = undefined;
      this.nextMove = now + 250;
    }
    if (now >= this.nextMove && !this.emote) {
      const fromHome = Math.hypot(this.pos.x - home.x, this.pos.z - home.z);
      const v = this.speed * (this.visit && fromHome > radius ? 1.25 : 1);
      if (fromHome > radius) {
        // Heading back (or off to visit): a little wiggle gets them round things in the way.
        const a = Math.atan2(home.z - this.pos.z, home.x - this.pos.x) + randomFloat(-0.5, 0.5);
        this.velocity = { x: Math.cos(a) * v, z: Math.sin(a) * v };
        this.nextMove = now + randomBetween(500, 1200);
      } else if (Math.random() < (this.festive || this.visit ? 0.4 : 0.22)) {
        // Stop for a moment and do something fun.
        this.velocity = { x: 0, z: 0 };
        const kind = this.festive || this.visit ? randomPick(["hop", "spin", "wave", "hop"] as const) : randomPick(["wave", "hop", "spin", "wave"] as const);
        const len = kind === "spin" ? 900 : kind === "hop" ? 1400 : 1600;
        this.emote = { kind, start: now, until: now + len };
        this.nextMove = now + len + randomBetween(300, 900);
      } else if (Math.random() < 0.12) {
        this.velocity = { x: 0, z: 0 };
        this.nextMove = now + randomBetween(600, 1500);
      } else {
        const a = randomFloat(0, Math.PI * 2);
        this.velocity = { x: Math.cos(a) * v, z: Math.sin(a) * v };
        this.nextMove = now + randomBetween(900, 2600);
      }
    }
    const moving = !this.emote && (this.velocity.x !== 0 || this.velocity.z !== 0);
    if (moving) {
      if (collision.move(this.pos, this.velocity.x * dt, this.velocity.z * dt, 0.25)) {
        blocked = true;
        this.nextMove = Math.min(this.nextMove, now + 200);
      }
      this.rig.root.rotation.y = Math.atan2(this.velocity.x, this.velocity.z);
      this.walkPhase += dt * 9 * (this.speed / WALK_SPEED);
    }
    if (blocked && this.visit && Math.random() < 0.01) this.visit = undefined; // Can't get there: give up and go home.
    this.walkAmount += ((moving ? 1 : 0) - this.walkAmount) * Math.min(1, dt * 8);
    animateWalk(this.rig, this.walkPhase, this.walkAmount);
    this.rig.armR.rotation.x = Math.sin(this.walkPhase) * 0.7 * this.walkAmount;
    this.hopY = 0;
    const e = this.emote;
    if (e) {
      const k = (now - e.start) / (e.until - e.start);
      if (k >= 1) {
        this.emote = undefined;
        this.rig.armL.rotation.z = 0;
        this.rig.armR.rotation.z = 0;
      } else if (e.kind === "wave") {
        this.rig.armR.rotation.x = -2.6;
        this.rig.armR.rotation.z = Math.sin(now / 90) * 0.5;
      } else if (e.kind === "hop") {
        this.hopY = Math.abs(Math.sin(k * Math.PI * 3)) * 0.35;
        this.rig.armR.rotation.x = -2.8;
        this.rig.armL.rotation.x = -2.8;
      } else {
        this.rig.root.rotation.y += dt * 7;
        this.rig.armR.rotation.z = -1.2;
        this.rig.armL.rotation.z = 1.2;
      }
    }
  }
  private hopY = 0;
  /** How high they stand (fans sitting up on the bleachers). */
  seatY = 0;
  /** Fans cheer (jump and wave) while you're racing. */
  cheering = false;

  private updateFishing(now: number) {
    const f = this.fishing!;
    if (now >= f.biteUntil) {
      this.landCatch(now);
      f.nextBite = now + randomBetween(6000, 12000);
      f.biteUntil = f.nextBite + 1300;
    }
    const biting = now >= f.nextBite;
    const bob = biting ? -0.08 + Math.sin(now / 45) * 0.08 : Math.sin(now / 520) * 0.03;
    f.bobber.position.y = (this.fishAt ? -0.3 : POND_SURFACE) + bob;
    this.rig.armR.rotation.x = biting ? -0.6 + Math.sin(now / 60) * 0.1 : -0.9;

    this.rig.root.updateMatrixWorld(true);
    const tip = f.rodTip.getWorldPosition(new THREE.Vector3());
    const positions = f.line.geometry.attributes.position as THREE.BufferAttribute;
    positions.setXYZ(0, tip.x, tip.y, tip.z);
    positions.setXYZ(1, f.bobberX, f.bobber.position.y + 0.12, f.bobberZ);
    positions.needsUpdate = true;

    const period = biting ? 450 : 1600;
    f.rings.forEach((ring, i) => {
      const p = (now / period + i * 0.5) % 1;
      ring.scale.setScalar(0.15 + p * 0.6);
      (ring.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.7;
    });
  }

  /** A fish leaps out of the pond into the villager's hands. */
  private landCatch(now: number) {
    const f = this.fishing!;
    const mesh = buildFish(randomPick([0xe8833a, 0xb9c8d0, 0xd8b44a]));
    mesh.position.set(f.bobberX, POND_SURFACE, f.bobberZ);
    this.group.add(mesh);
    this.flying.push({ mesh, fromX: f.bobberX, fromZ: f.bobberZ, start: now });
    this.onCatch(this);
  }

  private updateFlyingFish(now: number) {
    this.flying = this.flying.filter((fish) => {
      const t = (now - fish.start) / 650;
      if (t >= 2) {
        this.group.remove(fish.mesh);
        return false;
      }
      const k = Math.min(1, t);
      const x = fish.fromX + (this.pos.x - fish.fromX) * k;
      const z = fish.fromZ + (this.pos.z - fish.fromZ) * k;
      const y = POND_SURFACE + (1.1 - POND_SURFACE) * k + Math.sin(k * Math.PI) * 1.4;
      fish.mesh.position.set(x, y, z);
      fish.mesh.rotation.set(Math.sin(t * 18) * 0.5, Math.atan2(this.pos.x - fish.fromX, this.pos.z - fish.fromZ), 0);
      return true;
    });
  }

  faceTowards(x: number, z: number) {
    if (this.activity === "fishing" || this.activity === "chopping") return;
    this.rig.root.rotation.y = Math.atan2(x - this.pos.x, z - this.pos.z);
  }

  private sync() {
    this.rig.root.position.set(this.pos.x, this.seatY + this.hopY, this.pos.z);
  }
}
