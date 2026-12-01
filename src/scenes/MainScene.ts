import Phaser from "phaser";
import { Player } from "../entities/Player";
import { Enemy, type EnemyKind } from "../entities/Enemy";
import { updateHud, setHudLine, setHudLineVisible, resetTransientHudLines } from "../hud";
import { playSwing, playHeal, playDoorOpen, playQuestComplete } from "../sound";
import {
  treasureFound,
  BUILDING_COUNT,
  getMaxHp,
  getElderQuest,
  markElderQuestGiven,
  markElderQuestCompleted,
  addBonusMaxHp,
  QUEST_KILL_TARGET,
} from "../gameState";

const TILE = 16;
const WORLD_COLS = 80;
const WORLD_ROWS = 60;
const WORLD_WIDTH = WORLD_COLS * TILE;
const WORLD_HEIGHT = WORLD_ROWS * TILE;
const PLAYER_SPEED = 90;
const SWORD_RANGE = 14;
const SWORD_REACH = 10;

// tiny-town.png tile indices (12 cols x 11 rows, 16px, 0 spacing)
const TT = {
  grass: [0, 1, 2],
  treeAutumn: 15,
  treeGreen: 16,
  bush: 5,
  roofBlueL: 48,
  roofBlueWindow: 51,
  roofBlueR: 50,
  roofBluePeakL: 60,
  roofBluePeak: 63,
  roofBluePeakR: 62,
  roofRedL: 52,
  roofRedWindow: 55,
  roofRedR: 54,
  roofRedPeakL: 64,
  roofRedPeak: 67,
  roofRedPeakR: 66,
  wallWoodL: 72,
  wallWoodR: 75,
  wallStoneL: 76,
  wallStoneR: 79,
  wallRed: 65,
  doorWood: 84,
  doorSimple: 85,
  doorStone: 89,
};

// tiny-dungeon.png tile indices (12 cols x 11 rows, 16px, 0 spacing)
const TD = {
  wizard: 84,
  villagerA: 85,
  villagerB: 86,
  elder: 100,
  girl: 99,
  sword: 104,
  heart: 115,
};

const HEART_DROP_CHANCE = 0.35;
const HEART_HEAL_AMOUNT = 1;

type BuildingBlueprint = number[][];
type BuildingVariant = "wood" | "red" | "stone";

interface BuildingDoor {
  x: number;
  y: number;
  solid: Phaser.GameObjects.Rectangle;
  image: Phaser.GameObjects.Image;
  open: boolean;
}

const BUILDING_WOOD: BuildingBlueprint = [
  [TT.roofBlueL, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueR],
  [TT.roofBluePeakL, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeakR],
  [TT.wallWoodL, TT.wallWoodL, TT.wallWoodL, TT.wallWoodL, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR],
  [TT.wallWoodL, TT.wallWoodL, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR],
  [TT.wallWoodL, TT.wallWoodL, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR],
  [TT.wallWoodL, TT.wallWoodL, TT.wallWoodR, TT.wallWoodR, TT.doorWood, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR, TT.wallWoodR],
];

const BUILDING_RED: BuildingBlueprint = [
  [TT.roofRedL, TT.roofRedWindow, TT.roofRedWindow, TT.roofRedWindow, TT.roofRedWindow, TT.roofRedWindow, TT.roofRedWindow, TT.roofRedWindow, TT.roofRedR],
  [TT.roofRedPeakL, TT.roofRedPeak, TT.roofRedPeak, TT.roofRedPeak, TT.roofRedPeak, TT.roofRedPeak, TT.roofRedPeak, TT.roofRedPeak, TT.roofRedPeakR],
  [TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed],
  [TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed],
  [TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed],
  [TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed, TT.doorSimple, TT.wallRed, TT.wallRed, TT.wallRed, TT.wallRed],
];

const BUILDING_STONE: BuildingBlueprint = [
  [TT.roofBlueL, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueWindow, TT.roofBlueR],
  [TT.roofBluePeakL, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeak, TT.roofBluePeakR],
  [TT.wallStoneL, TT.wallStoneL, TT.wallStoneL, TT.wallStoneL, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR],
  [TT.wallStoneL, TT.wallStoneL, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR],
  [TT.wallStoneL, TT.wallStoneL, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR],
  [TT.wallStoneL, TT.wallStoneL, TT.wallStoneR, TT.wallStoneR, TT.doorStone, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR, TT.wallStoneR],
];

interface MainSceneData {
  spawnX?: number;
  spawnY?: number;
  hp?: number;
  kills?: number;
}

function enlargeBuilding(blueprint: BuildingBlueprint): BuildingBlueprint {
  const width = 13;
  const height = 8;
  const center = Math.floor(width / 2);
  const doorFrames = new Set([TT.doorWood, TT.doorSimple, TT.doorStone]);

  return Array.from({ length: height }, (_, row) => {
    const sourceRow =
      row < 2
        ? blueprint[row]
        : row === height - 1
          ? blueprint[blueprint.length - 1]
          : blueprint[Math.min(row, blueprint.length - 2)];
    const expanded = Array.from({ length: width }, (_, col) => {
      if (col === 0) return sourceRow[0];
      if (col === width - 1) return sourceRow[sourceRow.length - 1];
      const sourceCol = 1 + Math.round(((col - 1) * (sourceRow.length - 3)) / (width - 3));
      return sourceRow[sourceCol];
    });

    if (row === height - 1) {
      const door = sourceRow.find((frame) => doorFrames.has(frame));
      if (door !== undefined) {
        expanded[center - 1] = -1;
        expanded[center] = door;
        expanded[center + 1] = -1;
      }
    }

    return expanded;
  });
}

const LARGE_BUILDING_WOOD = enlargeBuilding(BUILDING_WOOD);
const LARGE_BUILDING_RED = enlargeBuilding(BUILDING_RED);
const LARGE_BUILDING_STONE = enlargeBuilding(BUILDING_STONE);

export class MainScene extends Phaser.Scene {
  private player!: Player;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private enemies: Enemy[] = [];
  private hearts: Phaser.GameObjects.Image[] = [];
  private transitioning = false;
  private spawnX?: number;
  private spawnY?: number;
  private spawnHp?: number;
  private kills = 0;
  private townspeople: Array<{
    sprite: Phaser.Physics.Arcade.Sprite;
    homeX: number;
    homeY: number;
    nextMove: number;
    name: string;
    dialogue: string[];
  }> = [];
  private talkKey!: Phaser.Input.Keyboard.Key;
  private retryKey!: Phaser.Input.Keyboard.Key;
  private greenOutfit!: Phaser.GameObjects.Graphics;
  private brownHair!: Phaser.GameObjects.Graphics;
  private doors: BuildingDoor[] = [];
  private doorZones: Array<{
    zone: Phaser.GameObjects.Zone;
    variant: BuildingVariant;
    doorX: number;
    returnY: number;
    door: BuildingDoor;
    buildingId: number;
  }> = [];

  constructor() {
    super("MainScene");
  }

  init(data: MainSceneData) {
    this.spawnX = data?.spawnX;
    this.spawnY = data?.spawnY;
    this.spawnHp = data?.hp;
    this.kills = data?.kills ?? 0;
    this.transitioning = false;
    this.enemies = [];
    this.hearts = [];
    this.townspeople = [];
    this.doors = [];
    this.doorZones = [];
  }

  preload() {
    this.load.spritesheet("tiny-town", "assets/tiny-town.png", {
      frameWidth: TILE,
      frameHeight: TILE,
    });
    this.load.spritesheet("tiny-dungeon", "assets/tiny-dungeon.png", {
      frameWidth: TILE,
      frameHeight: TILE,
    });
  }

  create() {
    resetTransientHudLines();
    this.solids = this.physics.add.staticGroup();

    this.buildGround();
    const buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint; variant: BuildingVariant }> = [
      { x: 12, y: 8, type: LARGE_BUILDING_WOOD, variant: "wood" },
      { x: 28, y: 8, type: LARGE_BUILDING_RED, variant: "red" },
      { x: 44, y: 8, type: LARGE_BUILDING_STONE, variant: "stone" },
      { x: 60, y: 10, type: LARGE_BUILDING_RED, variant: "red" },
      { x: 12, y: 24, type: LARGE_BUILDING_RED, variant: "red" },
      { x: 28, y: 24, type: LARGE_BUILDING_WOOD, variant: "wood" },
      { x: 44, y: 24, type: LARGE_BUILDING_STONE, variant: "stone" },
      { x: 60, y: 24, type: LARGE_BUILDING_WOOD, variant: "wood" },
      { x: 12, y: 42, type: LARGE_BUILDING_STONE, variant: "stone" },
      { x: 28, y: 42, type: LARGE_BUILDING_RED, variant: "red" },
      { x: 44, y: 42, type: LARGE_BUILDING_WOOD, variant: "wood" },
      { x: 60, y: 42, type: LARGE_BUILDING_STONE, variant: "stone" },
    ];
    this.buildTrees(buildingSpots);
    buildingSpots.forEach((spot, buildingId) => {
      this.buildBuilding(spot.x, spot.y, spot.type, spot.variant, buildingId);
    });

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const spawnX = this.spawnX ?? TILE * 10;
    const spawnY = this.spawnY ?? TILE * 20;
    this.player = new Player(this, spawnX, spawnY, { speed: PLAYER_SPEED, maxHp: getMaxHp(), hp: this.spawnHp });
    this.physics.add.collider(this.player.sprite, this.solids);
    this.wireDoorOverlaps();

    this.greenOutfit = this.add.graphics();
    this.greenOutfit.fillStyle(0x58c96b);
    this.greenOutfit.fillRect(-5, 2, 10, 8);
    this.greenOutfit.setDepth(this.player.y - 1);

    this.brownHair = this.add.graphics();
    this.brownHair.fillStyle(0x8a4f35);
    this.brownHair.fillRect(-2, -10, 4, 1);
    this.brownHair.fillRect(-1, -11, 2, 1);
    this.brownHair.setDepth(this.player.y + 1);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncPlayerAppearance, this);

    this.spawnNpc(TILE * 6, TILE * 20, TD.wizard);
    this.spawnNpc(TILE * 20, TILE * 20, TD.elder);
    this.spawnNpc(TILE * 36, TILE * 20, TD.girl);
    this.spawnNpc(TILE * 52, TILE * 20, TD.villagerA);
    this.spawnNpc(TILE * 68, TILE * 20, TD.villagerB);
    this.spawnNpc(TILE * 6, TILE * 36, TD.girl);
    this.spawnNpc(TILE * 20, TILE * 36, TD.elder);
    this.spawnNpc(TILE * 36, TILE * 36, TD.villagerA);
    this.spawnNpc(TILE * 52, TILE * 36, TD.wizard);
    this.spawnNpc(TILE * 68, TILE * 36, TD.villagerB);
    this.spawnNpc(TILE * 6, TILE * 55, TD.girl);
    this.spawnNpc(TILE * 36, TILE * 55, TD.villagerA);

    this.spawnEnemies();
    for (const townsperson of this.townspeople) {
      this.physics.add.collider(townsperson.sprite, this.solids);
      this.physics.add.collider(townsperson.sprite, this.player.sprite);
    }

    this.talkKey = this.input.keyboard!.addKey("E");
    this.retryKey = this.input.keyboard!.addKey("R");

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    cam.startFollow(this.player.sprite, true);
    cam.setZoom(3);
    cam.fadeIn(250);

    this.addAtmosphere();
  }

  update(_time: number, delta: number) {
    const { attacking } = this.player.update(delta);

    for (const enemy of this.enemies) {
      enemy.update(delta, this.player.x, this.player.y);
      if (!enemy.dead && !this.player.isInvulnerable) {
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.sprite.x, enemy.sprite.y);
        if (dist < 14) {
          this.player.takeDamage(1, enemy.sprite.x, enemy.sprite.y);
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead || e.sprite.active);

    if (attacking && !this.player.isDead) {
      this.performSwordSwing();
    }

    updateHud({ hp: this.player.hp, maxHp: this.player.maxHp, kills: this.kills });
    setHudLine("treasure", `Treasure: ${treasureFound()}/${BUILDING_COUNT}`, {
      x: 6,
      y: 30,
      fontSize: 10,
      color: "#fff2b3",
    });
    setHudLine(
      "hint",
      this.player.isDead ? "You died... Press R to retry" : "WASD/Arrows move · SPACE attack",
      { x: 6, y: 42, fontSize: 8, color: this.player.isDead ? "#ff6666" : "#cccccc" },
    );

    if (this.player.isDead) {
      if (Phaser.Input.Keyboard.JustDown(this.retryKey)) {
        this.scene.restart();
        return;
      }
    }
    this.updateTownspeople();
    this.updateConversation();
    this.updateHeartPickups();
    this.syncPlayerAppearance();
  }

  private syncPlayerAppearance() {
    this.greenOutfit.setPosition(this.player.x, this.player.y);
    this.brownHair.setPosition(this.player.x, this.player.y);
    this.greenOutfit.setDepth(this.player.y - 1);
    this.brownHair.setDepth(this.player.y + 1);
  }

  private performSwordSwing() {
    playSwing();
    const offsets: Record<string, { dx: number; dy: number; angle: number }> = {
      up: { dx: 0, dy: -SWORD_REACH, angle: 0 },
      down: { dx: 0, dy: SWORD_REACH, angle: 180 },
      left: { dx: -SWORD_REACH, dy: 0, angle: -90 },
      right: { dx: SWORD_REACH, dy: 0, angle: 90 },
    };
    const { dx, dy, angle } = offsets[this.player.facing];
    const hitX = this.player.x + dx;
    const hitY = this.player.y + dy;

    const swordImg = this.add.image(hitX, hitY, "tiny-dungeon", TD.sword);
    swordImg.setAngle(angle);
    swordImg.setDepth(this.player.y + 1);
    this.tweens.add({
      targets: swordImg,
      alpha: 0,
      duration: 150,
      onComplete: () => swordImg.destroy(),
    });

    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const dist = Phaser.Math.Distance.Between(hitX, hitY, enemy.sprite.x, enemy.sprite.y);
      if (dist < SWORD_RANGE) {
        enemy.takeDamage(1, this.player.x, this.player.y);
        if (enemy.dead) {
          this.kills++;
          if (Math.random() < HEART_DROP_CHANCE) {
            this.spawnHeartPickup(enemy.sprite.x, enemy.sprite.y);
          }
        }
      }
    }
  }

  private spawnHeartPickup(x: number, y: number) {
    const pickup = this.add.image(x, y, "tiny-dungeon", TD.heart).setScale(0.85);
    pickup.setDepth(y);
    this.tweens.add({
      targets: pickup,
      y: y - 3,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.hearts.push(pickup);
  }

  private updateHeartPickups() {
    this.hearts = this.hearts.filter((heart) => {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, heart.x, heart.y);
      if (dist < 10) {
        this.player.heal(HEART_HEAL_AMOUNT);
        playHeal();
        heart.destroy();
        return false;
      }
      return true;
    });
  }

  private spawnEnemies() {
    const rng = new Phaser.Math.RandomDataGenerator(["enemy-seed"]);
    const kinds: EnemyKind[] = ["slime", "crab", "mushroom"];
    for (let i = 0; i < 10; i++) {
      const x = rng.between(4, WORLD_COLS - 4) * TILE;
      const y = rng.between(4, WORLD_ROWS - 4) * TILE;
      const kind = Phaser.Utils.Array.GetRandom(kinds);
      const enemy = new Enemy(this, x, y, kind);
      this.physics.add.collider(enemy.sprite, this.solids);
      this.physics.add.collider(enemy.sprite, this.player.sprite);
      this.enemies.push(enemy);
    }
  }

  private buildGround() {
    const map = this.make.tilemap({
      tileWidth: TILE,
      tileHeight: TILE,
      width: WORLD_COLS,
      height: WORLD_ROWS,
    });
    const tileset = map.addTilesetImage("tiny-town", "tiny-town", TILE, TILE, 0, 0)!;
    const layer = map.createBlankLayer("ground", tileset, 0, 0)!;

    const rng = new Phaser.Math.RandomDataGenerator(["ground-seed"]);
    for (let y = 0; y < WORLD_ROWS; y++) {
      for (let x = 0; x < WORLD_COLS; x++) {
        const roll = rng.frac();
        const tile = roll < 0.9 ? TT.grass[0] : roll < 0.96 ? TT.grass[1] : TT.grass[2];
        layer.putTileAt(tile, x, y);
      }
    }
  }

  private buildTrees(buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint }>) {
    const rng = new Phaser.Math.RandomDataGenerator(["tree-seed"]);
    const types = [TT.treeGreen, TT.treeGreen, TT.treeAutumn, TT.bush];
    for (let i = 0; i < 90; i++) {
      const tileX = rng.between(1, WORLD_COLS - 2);
      const tileY = rng.between(1, WORLD_ROWS - 2);
      const overlapsBuilding = buildingSpots.some(
        (spot) =>
          tileX >= spot.x - 1 &&
          tileX <= spot.x + spot.type[0].length &&
          tileY >= spot.y - 1 &&
          tileY <= spot.y + spot.type.length,
      );
      if (overlapsBuilding) continue;

      const x = tileX * TILE + TILE / 2;
      const y = tileY * TILE + TILE / 2;
      const frame = Phaser.Utils.Array.GetRandom(types);
      const tree = this.add.image(x, y, "tiny-town", frame);
      tree.setOrigin(0.5, 0.85);
      tree.setDepth(y);
      this.addSolid(x, y - 6, TILE - 2, TILE - 2);
    }
  }

  private buildBuilding(
    tileX: number,
    tileY: number,
    blueprint: BuildingBlueprint,
    variant: BuildingVariant,
    buildingId: number,
  ) {
    const map = this.make.tilemap({
      tileWidth: TILE,
      tileHeight: TILE,
      width: blueprint[0].length,
      height: blueprint.length,
    });
    const tileset = map.addTilesetImage("tiny-town", "tiny-town", TILE, TILE, 0, 0)!;
    const layer = map.createBlankLayer("building", tileset, tileX * TILE, tileY * TILE)!;

    const doorFrames = new Set([TT.doorWood, TT.doorSimple, TT.doorStone]);
    for (let row = 0; row < blueprint.length; row++) {
      for (let col = 0; col < blueprint[row].length; col++) {
        const frame = blueprint[row][col];
        if (frame >= 0 && !doorFrames.has(frame)) layer.putTileAt(frame, col, row);
      }
    }
    layer.setDepth(tileY * TILE);

    this.addSolid(
      tileX * TILE + (blueprint[0].length * TILE) / 2,
      tileY * TILE + TILE * 1.5,
      blueprint[0].length * TILE - 2,
      TILE * 3 - 2,
    );

    for (let row = 2; row < blueprint.length; row++) {
      for (let col = 0; col < blueprint[row].length; col++) {
        const frame = blueprint[row][col];
        const x = tileX * TILE + col * TILE + TILE / 2;
        const y = tileY * TILE + row * TILE + TILE / 2;
        if (doorFrames.has(frame)) {
          const solid = this.addSolid(x, y, TILE * 2 - 2, TILE - 2);
          const image = this.add
            .image(x, y, "tiny-town", frame)
            .setDisplaySize(TILE * 2, TILE * 2)
            .setDepth(y + 1);
          const door = { x, y, solid, image, open: false };
          this.doors.push(door);

          const doorWorldY = tileY * TILE + blueprint.length * TILE;
          const zone = this.add.zone(x, doorWorldY + 2, TILE * 2 - 4, 12);
          this.physics.add.existing(zone, true);
          this.doorZones.push({
            zone,
            variant,
            doorX: x,
            returnY: doorWorldY + TILE * 0.75,
            door,
            buildingId,
          });
          continue;
        }
        if (frame < 0) continue;

        const isOuterWall =
          col === 0 ||
          col === blueprint[row].length - 1 ||
          row === 2 ||
          row === blueprint.length - 1;
        if (isOuterWall) {
          this.addSolid(x, y, TILE - 2, TILE - 2);
        }
      }

    }
  }

  // Buildings and door zones are created before the player, so wire overlaps
  // after constructing the player.
  private wireDoorOverlaps() {
    for (const door of this.doorZones) {
      this.physics.add.overlap(this.player.sprite, door.zone, () => {
        if (door.door.open) this.enterBuilding(door.variant, door.doorX, door.returnY, door.buildingId);
      });
    }
  }

  private spawnNpc(x: number, y: number, frame: number) {
    const npc = this.physics.add.sprite(x, y, "tiny-dungeon", frame);
    npc.setCollideWorldBounds(true);
    npc.setSize(8, 8);
    npc.setOffset(4, 6);
    npc.setDepth(y);
    this.townspeople.push({
      sprite: npc,
      homeX: x,
      homeY: y,
      nextMove: this.time.now + Phaser.Math.Between(500, 2500),
      name: frame === TD.elder ? "Elder Moss" : frame === TD.wizard ? "Green Seer" : frame === TD.girl ? "Mira" : "Rowan",
      dialogue: this.getNpcDialogue(frame),
    });
  }

  private getNpcDialogue(frame: number) {
    if (frame === TD.wizard) {
      return ["The old forest is awake today.", "Stay on the village paths and you will be welcome."];
    }
    if (frame === TD.elder) {
      return ["Good to see a young traveler.", "There are many warm houses beyond the green."];
    }
    if (frame === TD.girl) {
      return ["Hello! I am gathering flowers for the village.", "You can come inside the houses through their doors."];
    }
    return ["Welcome to Greenmeadow.", "The market is quiet, but the village is friendly."];
  }

  private getElderMossLine(): string {
    const quest = getElderQuest();

    if (quest.completed) {
      return "Thanks again for clearing those pests, traveler.";
    }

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

  private updateTownspeople() {
    for (const townsperson of this.townspeople) {
      const npc = townsperson.sprite;

      if (this.time.now >= townsperson.nextMove) {
        const distanceFromHome = Phaser.Math.Distance.Between(
          npc.x,
          npc.y,
          townsperson.homeX,
          townsperson.homeY,
        );

        if (distanceFromHome > TILE * 5) {
          const angle = Phaser.Math.Angle.Between(npc.x, npc.y, townsperson.homeX, townsperson.homeY);
          npc.setVelocity(Math.cos(angle) * 18, Math.sin(angle) * 18);
        } else if (Phaser.Math.FloatBetween(0, 1) < 0.3) {
          npc.setVelocity(0, 0);
        } else {
          const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
          npc.setVelocity(Math.cos(angle) * 18, Math.sin(angle) * 18);
        }

        townsperson.nextMove = this.time.now + Phaser.Math.Between(1200, 3600);
      }

      if (npc.body!.velocity.x < 0) npc.setFlipX(true);
      else if (npc.body!.velocity.x > 0) npc.setFlipX(false);

      npc.setDepth(npc.y);
    }
  }

  private updateConversation() {
    let nearbyDoor: (typeof this.doors)[number] | undefined;
    let nearestDoorDistance = 30;
    for (const door of this.doors) {
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, door.x, door.y);
      if (distance < nearestDoorDistance) {
        nearestDoorDistance = distance;
        nearbyDoor = door;
      }
    }

    if (nearbyDoor) {
      setHudLine("prompt", nearbyDoor.open ? "Door is open — walk in" : "E  Open door", {
        x: 400,
        y: 540,
        originX: 0.5,
        originY: 0.5,
        fontSize: 12,
        color: "#fffbe3",
        background: "#263b32",
        padding: 6,
      });
      if (!nearbyDoor.open && Phaser.Input.Keyboard.JustDown(this.talkKey)) {
        nearbyDoor.open = true;
        playDoorOpen();
        nearbyDoor.image.setVisible(false);
        const body = nearbyDoor.solid.body;
        if (body instanceof Phaser.Physics.Arcade.StaticBody) body.enable = false;
      }
      setHudLineVisible("dialogue", false);
      return;
    }

    let nearby:
      | {
          sprite: Phaser.Physics.Arcade.Sprite;
          name: string;
          dialogue: string[];
        }
      | undefined;

    let nearestDistance = 30;
    for (const townsperson of this.townspeople) {
      const distance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        townsperson.sprite.x,
        townsperson.sprite.y,
      );
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearby = townsperson;
      }
    }

    if (!nearby) {
      setHudLineVisible("prompt", false);
      setHudLineVisible("dialogue", false);
      return;
    }

    setHudLine("prompt", `E  Talk to ${nearby.name}`, {
      x: 400,
      y: 540,
      originX: 0.5,
        originY: 0.5,
      fontSize: 12,
      color: "#fffbe3",
      background: "#263b32",
      padding: 6,
    });

    if (Phaser.Input.Keyboard.JustDown(this.talkKey)) {
      const line =
        nearby.name === "Elder Moss" ? this.getElderMossLine() : Phaser.Utils.Array.GetRandom(nearby.dialogue);
      setHudLine("dialogue", `${nearby.name}: ${line}`, {
        x: 400,
        y: 570,
        originX: 0.5,
        originY: 0.5,
        fontSize: 12,
        color: "#ffffff",
        background: "#1d2924",
        padding: 8,
        maxWidth: 620,
        align: "center",
      });
      this.time.delayedCall(4200, () => {
        setHudLineVisible("dialogue", false);
      });
    }
  }

  private addSolid(x: number, y: number, width: number, height: number) {
    const rect = this.add.rectangle(x, y, width, height);
    rect.setVisible(false);
    this.physics.add.existing(rect, true);
    this.solids.add(rect);
    return rect;
  }

  private enterBuilding(variant: BuildingVariant, returnX: number, returnY: number, buildingId: number) {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      this.scene.start("InteriorScene", {
        variant,
        returnX,
        returnY,
        hp: this.player.hp,
        kills: this.kills,
        buildingId,
      });
    });
  }

  private addAtmosphere() {
    const { width, height } = this.scale;

    if (!this.textures.exists("vignette")) {
      const texture = this.textures.createCanvas("vignette", width, height)!;
      const ctx = texture.getContext();

      const radial = ctx.createRadialGradient(
        width / 2,
        height / 2,
        height * 0.25,
        width / 2,
        height / 2,
        height * 0.7,
      );
      radial.addColorStop(0, "rgba(255,255,255,1)");
      radial.addColorStop(1, "rgba(30,20,45,0.6)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);
      texture.refresh();
    }

    this.add
      .image(0, 0, "vignette")
      .setOrigin(0, 0)
      .setDisplaySize(width, height)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(100000);

    this.cameras.main.setBackgroundColor(0x161320);
  }
}
