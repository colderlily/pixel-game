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
import { addInventoryItem, formatInventory, readInventory, removeInventoryItem } from "../inventory";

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

const SMALL_BUILDING_WOOD = BUILDING_WOOD;
const SMALL_BUILDING_RED = BUILDING_RED;
const SMALL_BUILDING_STONE = BUILDING_STONE;

interface TreeResource {
  image: Phaser.GameObjects.Image;
  solid: Phaser.GameObjects.Rectangle;
  x: number;
  y: number;
  hits: number;
}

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
  private inventoryKey!: Phaser.Input.Keyboard.Key;
  private mapKey!: Phaser.Input.Keyboard.Key;
  private dialogueText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private inventoryPanel!: Phaser.GameObjects.Text;
  private mapPanel!: Phaser.GameObjects.Graphics;
  private mapLabel!: Phaser.GameObjects.Text;
  private mapMarker!: Phaser.GameObjects.Graphics;
  private greenOutfit!: Phaser.GameObjects.Graphics;
  private brownHair!: Phaser.GameObjects.Graphics;
  private trees: TreeResource[] = [];
  private pondX = 0;
  private pondY = 0;
  private pondWidth = 0;
  private pondHeight = 0;
  private craftingTableX = 0;
  private craftingTableY = 0;
  private interactionMessage = "";
  private interactionMessageUntil = 0;
  private nextFishAt = 0;
  private doors: BuildingDoor[] = [];
  private doorZones: Array<{
    zone: Phaser.GameObjects.Zone;
    variant: BuildingVariant;
    houseId: string;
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
    this.trees = [];
    this.interactionMessageUntil = 0;
    this.nextFishAt = 0;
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
    const buildingSpots: Array<{ id: string; x: number; y: number; type: BuildingBlueprint; variant: BuildingVariant }> = [
      { id: "north-wood", x: 12, y: 8, type: SMALL_BUILDING_WOOD, variant: "wood" },
      { id: "north-red", x: 28, y: 8, type: SMALL_BUILDING_RED, variant: "red" },
      { id: "north-stone", x: 44, y: 8, type: SMALL_BUILDING_STONE, variant: "stone" },
      { id: "northeast-red", x: 60, y: 10, type: SMALL_BUILDING_RED, variant: "red" },
      { id: "middle-west-red", x: 12, y: 24, type: SMALL_BUILDING_RED, variant: "red" },
      { id: "middle-wood", x: 28, y: 24, type: SMALL_BUILDING_WOOD, variant: "wood" },
      { id: "middle-stone", x: 44, y: 24, type: SMALL_BUILDING_STONE, variant: "stone" },
      { id: "middle-east-wood", x: 60, y: 24, type: SMALL_BUILDING_WOOD, variant: "wood" },
      { id: "southwest-stone", x: 12, y: 42, type: SMALL_BUILDING_STONE, variant: "stone" },
      { id: "south-red", x: 28, y: 42, type: SMALL_BUILDING_RED, variant: "red" },
      { id: "south-wood", x: 44, y: 42, type: SMALL_BUILDING_WOOD, variant: "wood" },
      { id: "southeast-stone", x: 60, y: 42, type: SMALL_BUILDING_STONE, variant: "stone" },
    ];
    const pondSpot = { x: 4, y: 35, width: 8, height: 5 };
    const craftingTableSpot = { x: 14, y: 37 };
    const pondExclusion = {
      x: pondSpot.x - 1,
      y: pondSpot.y - 1,
      width: pondSpot.width + 2,
      height: pondSpot.height + 2,
    };
    const craftingTableExclusion = {
      x: craftingTableSpot.x - 1,
      y: craftingTableSpot.y - 1,
      width: 4,
      height: 4,
    };
    this.buildTrees(buildingSpots, [pondExclusion, craftingTableExclusion]);
    buildingSpots.forEach((spot, buildingId) => {
      this.buildBuilding(spot.id, spot.x, spot.y, spot.type, spot.variant, buildingId);
    });
    this.buildPond(pondSpot);
    this.buildCraftingTable(craftingTableSpot.x, craftingTableSpot.y);

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const spawnX = this.spawnX ?? TILE * 10;
    const spawnY = this.spawnY ?? TILE * 20;
    if (this.registry.get("starterToolsGranted") !== true) {
      let inventory = readInventory(this.registry.get("inventory"));
      inventory = addInventoryItem(inventory, "axe");
      inventory = addInventoryItem(inventory, "fishingRod");
      this.registry.set("inventory", inventory);
      this.registry.set("starterToolsGranted", true);
    }
    this.player = new Player(this, spawnX, spawnY, {
      speed: PLAYER_SPEED,
      maxHp: getMaxHp(),
      hp: this.spawnHp,
    });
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
    this.spawnNpc(TILE * 30, TILE * 36, TD.girl);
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
    this.inventoryKey = this.input.keyboard!.addKey("I");
    this.mapKey = this.input.keyboard!.addKey("M");
    this.promptText = this.add
      .text(400, 540, "", {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#fffbe3",
        backgroundColor: "#263b32",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(100001)
      .setVisible(false);
    this.dialogueText = this.add
      .text(400, 570, "", {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#fff",
        backgroundColor: "#1d2924",
        padding: { x: 12, y: 8 },
        align: "center",
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(100002)
      .setVisible(false);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    cam.startFollow(this.player.sprite, true);
    cam.setZoom(3);
    cam.fadeIn(250);

    this.addAtmosphere();
    this.buildHud();
    this.buildMiniMap(buildingSpots, pondSpot, craftingTableSpot);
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
    if (Phaser.Input.Keyboard.JustDown(this.inventoryKey)) {
      this.inventoryPanel.setVisible(!this.inventoryPanel.visible);
    }
    if (Phaser.Input.Keyboard.JustDown(this.mapKey)) {
      const visible = !this.mapPanel.visible;
      this.mapPanel.setVisible(visible);
      this.mapLabel.setVisible(visible);
      this.mapMarker.setVisible(visible);
    }
    if (this.inventoryPanel.visible) {
      this.inventoryPanel.setText(formatInventory(readInventory(this.registry.get("inventory"))));
    }
    if (this.mapMarker.visible) this.updateMiniMapMarker();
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

    this.chopNearbyTree();
  }

  private chopNearbyTree() {
    const inventory = readInventory(this.registry.get("inventory"));
    if (inventory.axe === 0) return;

    const tree = this.trees
      .map((candidate) => {
        const dx = candidate.x - this.player.x;
        const dy = candidate.y - TILE * 0.35 - this.player.y;
        const forward = this.player.facing === "right" ? dx
          : this.player.facing === "left" ? -dx
            : this.player.facing === "down" ? dy : -dy;
        const sideways = this.player.facing === "left" || this.player.facing === "right" ? Math.abs(dy) : Math.abs(dx);
        return { candidate, distance: Math.hypot(dx, dy), forward, sideways };
      })
      .filter(({ forward, sideways }) => forward >= -4 && forward <= 28 && sideways <= 17)
      .sort((a, b) => a.distance - b.distance)[0]?.candidate;

    if (!tree) return;
    tree.hits++;
    tree.image.setTint(tree.hits === 1 ? 0xc3b879 : 0xdbc987);
    if (tree.hits < 3) return;

    tree.image.destroy();
    const body = tree.solid.body;
    if (body instanceof Phaser.Physics.Arcade.StaticBody) body.enable = false;
    const stump = this.add.graphics();
    stump.fillStyle(0x75492d);
    stump.fillRect(tree.x - 5, tree.y - 7, 10, 8);
    stump.fillStyle(0xb7864f);
    stump.fillEllipse(tree.x, tree.y - 7, 8, 4);
    stump.setDepth(tree.y);
    this.trees = this.trees.filter((candidate) => candidate !== tree);

    let updated = readInventory(this.registry.get("inventory"));
    for (let wood = 0; wood < 3; wood++) updated = addInventoryItem(updated, "wood");
    this.registry.set("inventory", updated);
    this.setInteractionMessage("Tree chopped! You got 3 wood.");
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

  private buildTrees(
    buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint }>,
    extraExclusions: Array<{ x: number; y: number; width: number; height: number }> = [],
  ) {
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
      ) || extraExclusions.some(
        (exclusion) =>
          tileX >= exclusion.x &&
          tileX < exclusion.x + exclusion.width &&
          tileY >= exclusion.y &&
          tileY < exclusion.y + exclusion.height,
      );
      if (overlapsBuilding) continue;

      const x = tileX * TILE + TILE / 2;
      const y = tileY * TILE + TILE / 2;
      const frame = Phaser.Utils.Array.GetRandom(types);
      const tree = this.add.image(x, y, "tiny-town", frame);
      tree.setOrigin(0.5, 0.85);
      tree.setDepth(y);
      const solid = this.addSolid(x, y - TILE * 0.35, TILE, TILE);
      this.trees.push({ image: tree, solid, x, y, hits: 0 });
    }
  }

  private buildBuilding(
    houseId: string,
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
            houseId,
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

  private buildPond(spot: { x: number; y: number; width: number; height: number }) {
    this.pondX = (spot.x + spot.width / 2) * TILE;
    this.pondY = (spot.y + spot.height / 2) * TILE;
    this.pondWidth = spot.width * TILE;
    this.pondHeight = spot.height * TILE;

    const water = this.add.graphics();
    water.fillStyle(0x285b71, 1);
    water.fillEllipse(this.pondX, this.pondY, this.pondWidth, this.pondHeight);
    water.fillStyle(0x3e91a4, 1);
    water.fillEllipse(this.pondX, this.pondY, this.pondWidth - 10, this.pondHeight - 10);
    water.fillStyle(0x8bc4c0, 0.8);
    water.fillEllipse(this.pondX - 18, this.pondY - 13, 30, 7);
    water.lineStyle(3, 0x9b8054, 1);
    water.strokeEllipse(this.pondX, this.pondY, this.pondWidth + 4, this.pondHeight + 4);
    water.setDepth(this.pondY - 2);
    this.addSolid(this.pondX, this.pondY, this.pondWidth - 8, this.pondHeight - 8);
  }

  private buildCraftingTable(tileX: number, tileY: number) {
    this.craftingTableX = (tileX + 0.5) * TILE;
    this.craftingTableY = (tileY + 0.5) * TILE;

    const table = this.add.graphics();
    table.fillStyle(0x684329);
    table.fillRect(this.craftingTableX - 13, this.craftingTableY - 3, 5, 17);
    table.fillRect(this.craftingTableX + 8, this.craftingTableY - 3, 5, 17);
    table.fillStyle(0xb17a45);
    table.fillRect(this.craftingTableX - 17, this.craftingTableY - 8, 34, 8);
    table.lineStyle(2, 0xdeb777, 1);
    table.lineBetween(this.craftingTableX - 13, this.craftingTableY - 5, this.craftingTableX + 13, this.craftingTableY - 5);
    table.setDepth(this.craftingTableY + 8);
    this.addSolid(this.craftingTableX, this.craftingTableY + 4, 28, 18);

    const bonfires = readInventory(this.registry.get("inventory")).bonfire;
    for (let index = 0; index < bonfires; index++) this.drawBonfire(index);
  }

  private drawBonfire(index: number) {
    const x = this.craftingTableX + TILE * 2 + index * 24;
    const y = this.craftingTableY + TILE;
    const fire = this.add.graphics();
    fire.lineStyle(4, 0x75492d, 1);
    fire.lineBetween(x - 9, y + 5, x + 9, y - 1);
    fire.lineBetween(x - 8, y - 1, x + 8, y + 5);
    fire.fillStyle(0xc34132, 1);
    fire.fillTriangle(x, y - 15, x - 9, y + 3, x + 9, y + 3);
    fire.fillStyle(0xf08b37, 1);
    fire.fillTriangle(x, y - 10, x - 6, y + 2, x + 6, y + 2);
    fire.fillStyle(0xffdf75, 1);
    fire.fillTriangle(x, y - 5, x - 3, y + 1, x + 3, y + 1);
    fire.setDepth(y + 8);
  }

  // Buildings and door zones are created before the player, so wire overlaps
  // after constructing the player.
  private wireDoorOverlaps() {
    for (const door of this.doorZones) {
      this.physics.add.overlap(this.player.sprite, door.zone, () => {
        if (door.door.open) {
          this.enterBuilding(door.variant, door.houseId, door.doorX, door.returnY, door.buildingId);
        }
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

    const nearCraftingTable =
      Phaser.Math.Distance.Between(this.player.x, this.player.y, this.craftingTableX, this.craftingTableY) < TILE * 2;
    if (nearCraftingTable) {
      const showingMessage = this.time.now < this.interactionMessageUntil;
      const wood = readInventory(this.registry.get("inventory")).wood;
      this.promptText
        .setText(showingMessage ? this.interactionMessage : `E  Craft bonfire (3 wood; you have ${wood})`)
        .setVisible(true);
      this.dialogueText.setVisible(false);
      if (!showingMessage && !this.player.isDead && Phaser.Input.Keyboard.JustDown(this.talkKey)) {
        this.craftBonfire();
      }
      return;
    }

    const pondLeft = this.pondX - this.pondWidth / 2;
    const pondRight = this.pondX + this.pondWidth / 2;
    const pondTop = this.pondY - this.pondHeight / 2;
    const pondBottom = this.pondY + this.pondHeight / 2;
    const nearestPondX = Phaser.Math.Clamp(this.player.x, pondLeft, pondRight);
    const nearestPondY = Phaser.Math.Clamp(this.player.y, pondTop, pondBottom);
    const nearPond =
      Phaser.Math.Distance.Between(this.player.x, this.player.y, nearestPondX, nearestPondY) < TILE * 2;
    if (nearPond) {
      const showingMessage = this.time.now < this.interactionMessageUntil;
      const hasRod = readInventory(this.registry.get("inventory")).fishingRod > 0;
      this.promptText
        .setText(
          showingMessage
            ? this.interactionMessage
            : hasRod
              ? "E  Fish at the pond"
              : "You need a fishing rod to fish",
        )
        .setVisible(true);
      this.dialogueText.setVisible(false);
      if (!showingMessage && hasRod && !this.player.isDead && Phaser.Input.Keyboard.JustDown(this.talkKey)) {
        this.fishAtPond();
      }
      return;
    }

    const nearbyTree = this.trees.find(
      (tree) => Phaser.Math.Distance.Between(this.player.x, this.player.y, tree.x, tree.y) < TILE * 2,
    );
    if (nearbyTree) {
      const hasAxe = readInventory(this.registry.get("inventory")).axe > 0;
      this.promptText
        .setText(hasAxe ? "SPACE / click  Chop tree" : "You need an axe to chop trees")
        .setVisible(true);
      this.dialogueText.setVisible(false);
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

  private fishAtPond() {
    if (this.time.now < this.nextFishAt) {
      this.setInteractionMessage("Wait a moment before fishing again.");
      return;
    }
    const inventory = addInventoryItem(readInventory(this.registry.get("inventory")), "fish");
    this.registry.set("inventory", inventory);
    this.nextFishAt = this.time.now + 1800;
    this.setInteractionMessage("You caught a fish!");
  }

  private craftBonfire() {
    let inventory = readInventory(this.registry.get("inventory"));
    if (inventory.wood < 3) {
      this.setInteractionMessage("You need 3 wood to craft a bonfire.");
      return;
    }

    for (let piece = 0; piece < 3; piece++) inventory = removeInventoryItem(inventory, "wood");
    const bonfireIndex = inventory.bonfire;
    inventory = addInventoryItem(inventory, "bonfire");
    this.registry.set("inventory", inventory);
    this.drawBonfire(bonfireIndex);
    this.setInteractionMessage("Bonfire crafted!");
  }

  private setInteractionMessage(message: string) {
    this.interactionMessage = message;
    this.interactionMessageUntil = this.time.now + 2200;
  }

  private addSolid(x: number, y: number, width: number, height: number) {
    const rect = this.add.rectangle(x, y, width, height);
    rect.setVisible(false);
    this.physics.add.existing(rect, true);
    this.solids.add(rect);
    return rect;
  }

  private enterBuilding(
    variant: BuildingVariant,
    houseId: string,
    returnX: number,
    returnY: number,
    buildingId: number,
  ) {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      this.scene.start("InteriorScene", {
        variant,
        houseId,
        returnX,
        returnY,
        hp: this.player.hp,
        kills: this.kills,
        buildingId,
      });
    });
  }

  private buildMiniMap(
    buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint; variant: BuildingVariant }>,
    pondSpot: { x: number; y: number; width: number; height: number },
    craftingTableSpot: { x: number; y: number },
  ) {
    const panelX = 8;
    const panelY = 40;
    const panelWidth = 176;
    const panelHeight = 142;
    const mapX = panelX + 7;
    const mapY = panelY + 23;
    const mapWidth = panelWidth - 14;
    const mapHeight = panelHeight - 30;

    this.mapPanel = this.add.graphics();
    this.mapPanel.fillStyle(0x17231b, 0.94).fillRect(panelX, panelY, panelWidth, panelHeight);
    this.mapPanel.lineStyle(2, 0xd7c994, 1).strokeRect(panelX, panelY, panelWidth, panelHeight);
    this.mapPanel.fillStyle(0x47724b, 1).fillRect(mapX, mapY, mapWidth, mapHeight);
    this.mapPanel.lineStyle(1, 0x9cad70, 0.7).strokeRect(mapX, mapY, mapWidth, mapHeight);

    const houseColors: Record<BuildingVariant, number> = {
      wood: 0xb77b4a,
      red: 0xb85a57,
      stone: 0x9daeb1,
    };
    for (const spot of buildingSpots) {
      const x = mapX + (spot.x / WORLD_COLS) * mapWidth;
      const y = mapY + (spot.y / WORLD_ROWS) * mapHeight;
      const width = (spot.type[0].length / WORLD_COLS) * mapWidth;
      const height = (spot.type.length / WORLD_ROWS) * mapHeight;
      this.mapPanel.fillStyle(houseColors[spot.variant], 1).fillRect(x, y, width, height);
    }

    this.mapPanel.fillStyle(0x3e91a4, 1);
    this.mapPanel.fillEllipse(
      mapX + ((pondSpot.x + pondSpot.width / 2) / WORLD_COLS) * mapWidth,
      mapY + ((pondSpot.y + pondSpot.height / 2) / WORLD_ROWS) * mapHeight,
      (pondSpot.width / WORLD_COLS) * mapWidth,
      (pondSpot.height / WORLD_ROWS) * mapHeight,
    );
    this.mapPanel.fillStyle(0xb17a45, 1).fillRect(
      mapX + (craftingTableSpot.x / WORLD_COLS) * mapWidth,
      mapY + (craftingTableSpot.y / WORLD_ROWS) * mapHeight,
      4,
      4,
    );
    this.mapPanel.setScrollFactor(0).setDepth(200010).setVisible(true);

    this.mapLabel = this.add
      .text(panelX + 7, panelY + 4, "VILLAGE MAP  [M]", {
        fontFamily: "monospace",
        fontSize: "9px",
        color: "#fff2b3",
      })
      .setScrollFactor(0)
      .setDepth(200011)
      .setVisible(true);

    this.mapMarker = this.add.graphics().setScrollFactor(0).setDepth(200012).setVisible(true);
    this.updateMiniMapMarker(mapX, mapY, mapWidth, mapHeight);
  }

  private updateMiniMapMarker(
    mapX = 15,
    mapY = 63,
    mapWidth = 162,
    mapHeight = 112,
  ) {
    this.mapMarker.clear();
    this.mapMarker.fillStyle(0xfff078, 1);
    this.mapMarker.fillCircle(
      mapX + (this.player.x / WORLD_WIDTH) * mapWidth,
      mapY + (this.player.y / WORLD_HEIGHT) * mapHeight,
      3,
    );
  }

  private buildHud() {
    this.inventoryPanel = this.add
      .text(794, 34, formatInventory(readInventory(this.registry.get("inventory"))), {
        fontFamily: "monospace",
        fontSize: "9px",
        color: "#fff2b3",
        backgroundColor: "#1d2924",
        padding: { x: 8, y: 6 },
        lineSpacing: 4,
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(200001)
      .setVisible(false);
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
