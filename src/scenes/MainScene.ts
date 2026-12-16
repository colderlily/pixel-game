import Phaser from "phaser";
import { Player, PLAYER_SCALE } from "../entities/Player";
import { Enemy, type EnemyKind } from "../entities/Enemy";
import { WorldFx, routeLateObjectsToWorldCamera, shake } from "../effects";
import { buildSouthDistrict, MINE_ROCKS, SOUTH_EXCLUSIONS, SOUTH_MAP_FEATURES, SOUTH_PATHS } from "../southDistrict";
import {
  updateHud,
  updateInventoryBar,
  setInventorySelectHandler,
  updateInventoryModal,
  setInventoryModalHandlers,
  setHudLine,
  setHudLineVisible,
  resetTransientHudLines,
} from "../hud";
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
  getSideQuest,
  markSideQuestGiven,
  markSideQuestCompleted,
  type SideQuestId,
  advanceClock,
  formatClock,
  getNightAmount,
} from "../gameState";
import { loadSavedGame, saveGame } from "../saveGame";
import { getCoins, changeCoins } from "../economy";
import {
  addInventoryItem,
  isHandEquipment,
  INVENTORY_ITEMS,
  readInventory,
  removeInventoryItem,
  swapEquippedItem,
} from "../inventory";

const TILE = 16;
const WORLD_COLS = 200;
const WORLD_ROWS = 160;
const WORLD_WIDTH = WORLD_COLS * TILE;
const WORLD_HEIGHT = WORLD_ROWS * TILE;
const PLAYER_SPEED = 90;
const SWORD_RANGE = 14;
const SWORD_REACH = 10;

const OCEAN = { x: 80, y: 50, width: 112, height: 90 };
const ISLANDS = [
  { x: 106, y: 91, radiusX: 11, radiusY: 8 },
  { x: 136, y: 75, radiusX: 10, radiusY: 8 },
  { x: 164, y: 98, radiusX: 13, radiusY: 9 },
  { x: 149, y: 123, radiusX: 13, radiusY: 9 },
];
const BRIDGES = [
  { fromX: 77, fromY: 91, toX: 96, toY: 91 },
  { fromX: 116, fromY: 86, toX: 128, toY: 78 },
  { fromX: 142, fromY: 79, toX: 155, toY: 94 },
  { fromX: 163, fromY: 106, toX: 155, toY: 116 },
];

function isIslandTile(tileX: number, tileY: number): boolean {
  return ISLANDS.some((island) => {
    const dx = (tileX + 0.5 - island.x) / island.radiusX;
    const dy = (tileY + 0.5 - island.y) / island.radiusY;
    return dx * dx + dy * dy <= 1;
  });
}

function isBridgeTile(tileX: number, tileY: number): boolean {
  return BRIDGES.some(({ fromX, fromY, toX, toY }) => {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const lengthSquared = dx * dx + dy * dy;
    const progress = Phaser.Math.Clamp(
      ((tileX - fromX) * dx + (tileY - fromY) * dy) / lengthSquared,
      0,
      1,
    );
    const nearestX = fromX + progress * dx;
    const nearestY = fromY + progress * dy;
    return Math.hypot(tileX - nearestX, tileY - nearestY) <= 1.6;
  });
}

function isWaterTile(tileX: number, tileY: number): boolean {
  const insideOcean =
    tileX >= OCEAN.x &&
    tileX < OCEAN.x + OCEAN.width &&
    tileY >= OCEAN.y &&
    tileY < OCEAN.y + OCEAN.height;
  return insideOcean && !isIslandTile(tileX, tileY) && !isBridgeTile(tileX, tileY);
}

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

interface VillagePath {
  x: number;
  y: number;
  width: number;
  height: number;
}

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

interface RockResource {
  sprite: Phaser.GameObjects.Ellipse;
  thrown: boolean;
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
    activity: "wander" | "fishing" | "chopping" | "shopkeeper" | "idle";
    questId?: SideQuestId;
    activityGraphics?: Phaser.GameObjects.Graphics;
    propGraphics?: Phaser.GameObjects.Graphics;
    fishing?: { bobberX: number; bobberY: number; dirX: number; nextBite: number; biteUntil: number };
  }> = [];
  private playerLight?: Phaser.GameObjects.Image;
  private talkKey!: Phaser.Input.Keyboard.Key;
  private retryKey!: Phaser.Input.Keyboard.Key;
  private inventoryKey!: Phaser.Input.Keyboard.Key;
  private shieldKey!: Phaser.Input.Keyboard.Key;
  private inventoryLeftKey!: Phaser.Input.Keyboard.Key;
  private inventoryRightKey!: Phaser.Input.Keyboard.Key;
  private inventoryCloseKey!: Phaser.Input.Keyboard.Key;
  private shopSellKey!: Phaser.Input.Keyboard.Key;
  private selectItemKeys: Phaser.Input.Keyboard.Key[] = [];
  private selectedItemIndex = 1;
  private inventoryOpen = false;
  private inventoryPage: "equipment" | "save" = "equipment";
  private saveStatus = "No saved game yet.";
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private fx!: WorldFx;
  private dialogueText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private mapPanel!: Phaser.GameObjects.Graphics;
  private mapLabel!: Phaser.GameObjects.Text;
  private mapMarker!: Phaser.GameObjects.Graphics;
  private greenOutfit!: Phaser.GameObjects.Graphics;
  private brownHair!: Phaser.GameObjects.Graphics;
  private trees: TreeResource[] = [];
  private rocks: RockResource[] = [];
  private pondX = 0;
  private pondY = 0;
  private pondWidth = 0;
  private pondHeight = 0;
  private craftingTableX = 0;
  private craftingTableY = 0;
  private interactionMessage = "";
  private interactionMessageUntil = 0;
  private nextFishAt = 0;
  private nextFishBubblesAt = 0;
  private fishBubblesUntil = 0;
  private fishSpot?: { x: number; y: number };
  private fishBubbles: Phaser.GameObjects.Arc[] = [];
  private coinPickups: Array<{ sprite: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; amount: number }> = [];
  private woodPickups: Phaser.GameObjects.Graphics[] = [];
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
    let savedPlayer: { x: number; y: number; hp: number; kills: number } | null = null;
    const firstLoad = this.registry.get("saveLoaded") !== true;
    if (firstLoad) {
      const savedGame = loadSavedGame(this.registry);
      savedPlayer = savedGame.player;
      this.saveStatus = savedGame.status;
      this.registry.set("saveLoaded", true);
      this.registry.set("saveStatus", this.saveStatus);
    }
    this.saveStatus = this.registry.get("saveStatus") ?? this.saveStatus;
    this.spawnX = data?.spawnX ?? savedPlayer?.x;
    this.spawnY = data?.spawnY ?? savedPlayer?.y;
    const savedHp = data?.hp ?? savedPlayer?.hp;
    this.spawnHp = savedHp !== undefined && savedHp > 0 ? savedHp : undefined;
    this.kills = data?.kills ?? savedPlayer?.kills ?? 0;
    this.inventoryOpen = false;
    this.inventoryPage = "equipment";
    const savedItemIndex = this.registry.get("selectedItemIndex");
    this.selectedItemIndex =
      !firstLoad &&
      typeof savedItemIndex === "number" &&
      Number.isInteger(savedItemIndex) &&
      savedItemIndex >= 0 &&
      savedItemIndex < INVENTORY_ITEMS.length
        ? savedItemIndex
        : 1;
    this.registry.set("selectedItemIndex", this.selectedItemIndex);
    this.transitioning = false;
    this.enemies = [];
    this.hearts = [];
    this.townspeople = [];
    this.doors = [];
    this.doorZones = [];
    this.trees = [];
    this.rocks = [];
    this.interactionMessageUntil = 0;
    this.nextFishAt = 0;
    this.nextFishBubblesAt = 0;
    this.fishBubblesUntil = 0;
    this.fishSpot = undefined;
    this.fishBubbles = [];
    this.coinPickups = [];
    this.woodPickups = [];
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
    this.fx = new WorldFx(this);

    this.buildGround();
    this.buildOceanAndIslands();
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
    const islandBuildingSpots: Array<{ id: string; x: number; y: number; type: BuildingBlueprint; variant: BuildingVariant }> = [
      { id: "island-wood", x: 102, y: 87, type: SMALL_BUILDING_WOOD, variant: "wood" },
      { id: "island-red", x: 132, y: 70, type: SMALL_BUILDING_RED, variant: "red" },
      { id: "island-stone", x: 160, y: 92, type: SMALL_BUILDING_STONE, variant: "stone" },
      { id: "south-island-wood", x: 145, y: 117, type: SMALL_BUILDING_WOOD, variant: "wood" },
    ];
    const allBuildingSpots = [...buildingSpots, ...islandBuildingSpots];
    const pondSpot = { x: 4, y: 35, width: 8, height: 5 };
    const craftingTableSpot = { x: 14, y: 37 };
    const marketSpot = { x: 32, y: 19 };
    const villagePaths = [...this.getVillagePaths(buildingSpots), ...SOUTH_PATHS];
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
    const marketExclusion = { x: marketSpot.x - 1, y: marketSpot.y - 1, width: 7, height: 5 };
    this.buildVillagePaths(villagePaths);
    const openGroundExclusions = [
      pondExclusion,
      craftingTableExclusion,
      marketExclusion,
      { x: 12, y: 32, width: 4, height: 5 },
      { x: 74, y: 53, width: 5, height: 5 },
      ...villagePaths,
      ...SOUTH_EXCLUSIONS,
    ];
    this.buildTrees(allBuildingSpots, openGroundExclusions);
    this.fx.addGrassDecor(
      WORLD_COLS,
      WORLD_ROWS,
      TILE,
      (tileX, tileY) => this.isOpenGround(tileX, tileY, allBuildingSpots, openGroundExclusions),
      1.2,
    );
    this.buildRocks();
    buildingSpots.forEach((spot, buildingId) => {
      this.buildBuilding(spot.id, spot.x, spot.y, spot.type, spot.variant, buildingId);
    });
    islandBuildingSpots.forEach((spot, index) => {
      this.buildBuilding(spot.id, spot.x, spot.y, spot.type, spot.variant, buildingSpots.length + index);
    });
    this.buildPond(pondSpot);
    this.nextFishBubblesAt = this.time.now + Phaser.Math.Between(2500, 4500);
    this.buildCraftingTable(craftingTableSpot.x, craftingTableSpot.y);
    this.buildMarket(marketSpot.x, marketSpot.y);
    buildSouthDistrict(this, { addSolid: (x, y, w, h) => this.addSolid(x, y, w, h), fx: this.fx });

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
    if (this.registry.get("starterSwordGranted") !== true) {
      const inventory = addInventoryItem(readInventory(this.registry.get("inventory")), "sword");
      this.registry.set("inventory", inventory);
      this.registry.set("starterSwordGranted", true);
    }
    if (this.registry.get("starterShieldGranted") !== true) {
      let inventory = readInventory(this.registry.get("inventory"));
      if (inventory.shield === 0) inventory = addInventoryItem(inventory, "shield");
      this.registry.set("inventory", inventory);
      this.registry.set("starterShieldGranted", true);
    }
    if (this.registry.get("equipmentInventoryMigrated") !== true) {
      let inventory = readInventory(this.registry.get("inventory"));
      const selectedItem = INVENTORY_ITEMS[this.selectedItemIndex].id;
      if (isHandEquipment(selectedItem) && inventory[selectedItem] > 0) {
        inventory = removeInventoryItem(inventory, selectedItem);
      }
      if (this.registry.get("armorEquipped") === true && inventory.armor > 0) {
        inventory = removeInventoryItem(inventory, "armor");
      }
      this.registry.set("inventory", inventory);
      this.registry.set("equipmentInventoryMigrated", true);
    }
    updateInventoryBar(this.selectedItemIndex);
    this.player = new Player(this, spawnX, spawnY, {
      speed: PLAYER_SPEED,
      maxHp: getMaxHp(),
      hp: this.spawnHp,
    });
    this.player.setHeldItem(INVENTORY_ITEMS[this.selectedItemIndex].id);
    setInventorySelectHandler((index) => this.selectInventoryItem(index));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setInventorySelectHandler(null));
    const inventory = readInventory(this.registry.get("inventory"));
    const armorEquipped = this.registry.get("armorEquipped") === true;
    this.player.setWearingArmor(armorEquipped);
    this.registry.set("armorEquipped", armorEquipped);
    const selectedItem = INVENTORY_ITEMS[this.selectedItemIndex].id;
    const shieldRaised = this.registry.get("shieldRaised") === true &&
      (inventory.shield > 0 || selectedItem === "shield");
    this.player.setShieldRaised(shieldRaised);
    this.registry.set("shieldRaised", shieldRaised);
    this.physics.add.collider(this.player.sprite, this.solids);
    this.fx.addShadow(this.player.sprite, 15, 8.5 * PLAYER_SCALE);
    for (const rock of this.rocks) this.physics.add.collider(this.player.sprite, rock.sprite);
    this.wireDoorOverlaps();

    this.greenOutfit = this.add.graphics();
    this.greenOutfit.fillStyle(0x58c96b).fillRect(-5, -1, 10, 6);
    this.greenOutfit.fillStyle(0xf0d49a).fillRect(-2, -1, 4, 2);
    this.greenOutfit.fillStyle(0xd3a35b).fillRect(-4, 5, 8, 2);
    this.greenOutfit.fillStyle(0x50331f).fillRect(-4, 7, 3, 2);
    this.greenOutfit.fillRect(1, 7, 3, 2);
    this.greenOutfit.setScale(PLAYER_SCALE);
    this.greenOutfit.setDepth(this.player.y - 1);

    this.brownHair = this.add.graphics();
    this.brownHair.fillStyle(0x704126);
    this.brownHair.fillRect(-3, -10, 6, 2);
    this.brownHair.fillRect(-4, -8, 2, 2);
    this.brownHair.fillRect(2, -8, 2, 2);
    this.brownHair.fillStyle(0xa66b3c).fillRect(-2, -11, 4, 2);
    this.brownHair.fillStyle(0xc28b52).fillRect(-1, -11, 2, 1);
    this.brownHair.setScale(PLAYER_SCALE);
    this.brownHair.setDepth(this.player.y + 1);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncPlayerAppearance, this);

    this.spawnNpc(TILE * 6, TILE * 20, TD.wizard);
    this.spawnNpc(TILE * 20, TILE * 20, TD.elder);
    this.spawnNpc(TILE * 35, TILE * 23, TD.girl, "Market Keeper");
    this.spawnNpc(TILE * 52, TILE * 20, TD.villagerA);
    this.spawnNpc(TILE * 68, TILE * 20, TD.villagerB);
    this.spawnNpc(TILE * 30, TILE * 36, TD.girl);
    this.spawnNpc(TILE * 20, TILE * 36, TD.elder);
    this.spawnNpc(TILE * 36, TILE * 36, TD.villagerA);
    this.spawnNpc(TILE * 52, TILE * 36, TD.wizard);
    this.spawnNpc(TILE * 68, TILE * 36, TD.villagerB);
    this.spawnNpc(TILE * 6, TILE * 55, TD.girl);
    this.spawnNpc(TILE * 36, TILE * 55, TD.villagerA);
    this.spawnNpc(this.pondX - this.pondWidth / 2 - 10, this.pondY - 4, TD.villagerB, "Finn", "fishing");
    this.spawnNpc(this.pondX - 8, this.pondY - this.pondHeight / 2 - 9, TD.elder, "Old Brook", "fishing");
    this.spawnNpc(TILE * 76, TILE * 55, TD.villagerA, "Meadow Guide", "chopping", "meadowWood");
    this.spawnNpc(TILE * 106, TILE * 95, TD.girl, "Island Gardener");
    this.spawnNpc(TILE * 136, TILE * 79, TD.villagerA, "Tidewatch Fisher", "wander", "islandFish");
    this.spawnNpc(TILE * 165, TILE * 101, TD.villagerB, "Bridge Warden");
    this.spawnNpc(TILE * 149, TILE * 126, TD.elder, "Lighthouse Keeper", "wander", "lighthouseWood");

    this.spawnNpc(TILE * 33, TILE * 108, TD.villagerA, "Farmer Hale", "idle", undefined, [
      "Welcome to the south farm! Wheat, cabbages and pumpkins this year.",
      "The windmill grinds our flour. Mind the sheep, they wander.",
    ]);
    this.spawnNpc(TILE * 44, TILE * 136, TD.elder, "Miner Dell", "idle", undefined, [
      "This is the old Greenmeadow mine.",
      "Loose rocks lie all around the entrance. Pick them up, they make fine throwing stones.",
    ]);
    this.spawnNpc(TILE * 50, TILE * 100, TD.girl, "Shepherd Wren", "idle", undefined, [
      "These are my sheep and chickens.",
      "They're safe inside the fence, but slimes come out after dark.",
    ]);

    this.spawnEnemies();
    for (const townsperson of this.townspeople) {
      this.physics.add.collider(townsperson.sprite, this.solids);
      this.physics.add.collider(townsperson.sprite, this.player.sprite);
    }

    this.talkKey = this.input.keyboard!.addKey("E");
    this.shopSellKey = this.input.keyboard!.addKey("F");
    this.retryKey = this.input.keyboard!.addKey("R");
    this.inventoryKey = this.input.keyboard!.addKey("P");
    this.shieldKey = this.input.keyboard!.addKey("C");
    this.inventoryLeftKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
    this.inventoryRightKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
    this.inventoryCloseKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.selectItemKeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-"].map((key) =>
      this.input.keyboard!.addKey(key),
    );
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
    this.fx.applyColorGrade(cam);
    this.fx.addAmbientParticles(cam);

    this.addAtmosphere();
    this.uiCamera = this.cameras.add();
    this.uiCamera.setScroll(0, 0);
    this.uiCamera.ignore(
      this.children.list.filter((child) => child !== this.promptText && child !== this.dialogueText),
    );
    this.cameras.main.ignore([this.promptText, this.dialogueText]);
    this.buildHud();
    setInventoryModalHandlers(
      () => this.saveCurrentGame(),
      () => this.closeInventory(),
    );
    this.buildMiniMap(allBuildingSpots, pondSpot, craftingTableSpot, marketSpot, villagePaths);
    routeLateObjectsToWorldCamera(this, this.uiCamera);
  }

  update(_time: number, delta: number) {
    if (this.updateInventoryScreen()) return;

    advanceClock(delta);
    const night = getNightAmount();
    this.fx.setNightAmount(night);
    this.playerLight?.setPosition(this.player.x, this.player.y);

    const { attacking } = this.player.update(delta);
    for (let index = 0; index < this.selectItemKeys.length; index++) {
      if (Phaser.Input.Keyboard.JustDown(this.selectItemKeys[index])) {
        this.selectInventoryItem(index);
      }
    }

    if (Phaser.Input.Keyboard.JustDown(this.shieldKey)) {
      const hasShield =
        readInventory(this.registry.get("inventory")).shield > 0 ||
        INVENTORY_ITEMS[this.selectedItemIndex].id === "shield";
      if (this.player.isShieldRaised) {
        this.player.setShieldRaised(false);
        this.registry.set("shieldRaised", false);
      } else if (hasShield) {
        this.player.setShieldRaised(true);
        this.registry.set("shieldRaised", true);
      }
    }

    for (const enemy of this.enemies) {
      enemy.update(delta, this.player.x, this.player.y);
      if (!enemy.dead && !this.player.isInvulnerable) {
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.sprite.x, enemy.sprite.y);
        if (dist < 14) {
          if (this.player.isShieldRaised) {
            if (this.player.blockDamage(enemy.sprite.x, enemy.sprite.y)) {
              this.setInteractionMessage("You blocked the hit with your shield!");
            }
          } else {
            this.player.takeDamage(0.5, enemy.sprite.x, enemy.sprite.y);
          }
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead || e.sprite.active);

    if (attacking && !this.player.isDead) {
      const selectedItem = INVENTORY_ITEMS[this.selectedItemIndex].id;
      if (selectedItem === "food") this.eatFood();
      else if (selectedItem === "sword") this.performSwordSwing();
      else if (selectedItem === "axe") this.chopNearbyTree();
      else if (selectedItem === "rock") this.throwRock();
    }

    updateHud({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      kills: this.kills,
      coins: getCoins(this.registry.get("coins")),
      clock: formatClock(),
      night: night >= 0.5,
    });
    updateInventoryBar(this.selectedItemIndex);
    setHudLine("treasure", `Treasure: ${treasureFound()}/${BUILDING_COUNT}`, {
      x: 6,
      y: 30,
      fontSize: 10,
      color: "#fff2b3",
    });
    setHudLine(
      "hint",
      this.player.isDead
        ? "You died... Press R to retry"
        : "WASD/arrows/click move · 1-0/- select · SPACE use (eat food with 1) · C shield · P inventory",
      { x: 6, y: 42, fontSize: 8, color: this.player.isDead ? "#ff6666" : "#cccccc" },
    );

    if (this.player.isDead) {
      if (Phaser.Input.Keyboard.JustDown(this.retryKey)) {
        this.scene.restart();
        return;
      }
    }
    if (this.mapMarker.visible) this.updateMiniMapMarker();
    this.updateFishBubbles();
    this.updateTownspeople();
    this.updateConversation();
    this.updateHeartPickups();
    this.updateCoinPickups();
    this.updateWoodPickups();
    this.syncPlayerAppearance();
  }

  private eatFood() {
    const inventory = readInventory(this.registry.get("inventory"));
    if (inventory.food <= 0) {
      this.setInteractionMessage("You have no food. Buy some at the market (5 coins).");
      return;
    }
    if (this.player.hp >= this.player.maxHp) {
      this.setInteractionMessage("You're already at full health.");
      return;
    }
    this.registry.set("inventory", removeInventoryItem(inventory, "food"));
    this.player.heal(1);
    playHeal();
    this.setInteractionMessage("Yum! You ate some food and got back 1 heart.");
  }

  private selectInventoryItem(index: number) {
    if (index === this.selectedItemIndex) return;
    const currentItem = INVENTORY_ITEMS[this.selectedItemIndex].id;
    const nextItem = INVENTORY_ITEMS[index].id;
    let inventory = readInventory(this.registry.get("inventory"));
    if (nextItem === "armor" && this.registry.get("armorEquipped") !== true && inventory.armor === 0) {
      this.showEquipmentMessage("You don't have armor to equip.");
      return;
    }
    const updatedInventory = swapEquippedItem(inventory, currentItem, nextItem);
    if (!updatedInventory) {
      this.showEquipmentMessage(`You don't have a ${INVENTORY_ITEMS[index].label} to equip.`);
      return;
    }
    inventory = updatedInventory;
    if (nextItem === "armor" && this.registry.get("armorEquipped") !== true) {
      inventory = removeInventoryItem(inventory, "armor");
      this.player.setWearingArmor(true);
      this.registry.set("armorEquipped", true);
    }
    if (currentItem === "shield" && nextItem !== "shield") {
      this.player.setShieldRaised(false);
      this.registry.set("shieldRaised", false);
    }
    this.registry.set("inventory", inventory);
    this.selectedItemIndex = index;
    this.registry.set("selectedItemIndex", index);
    this.player.setHeldItem(INVENTORY_ITEMS[index].id);
  }

  private showEquipmentMessage(message: string) {
    setHudLine("equipMessage", message, {
      x: 400,
      y: 510,
      originX: 0.5,
      originY: 0.5,
      fontSize: 11,
      color: "#fff2b3",
      background: "#1d2924",
      padding: 5,
    });
    this.time.delayedCall(1800, () => setHudLineVisible("equipMessage", false));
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
          this.spawnCoinPickup(enemy.sprite.x, enemy.sprite.y, Phaser.Math.Between(2, 6));
        }
      }
    }

  }

  private chopNearbyTree() {
    if (INVENTORY_ITEMS[this.selectedItemIndex].id !== "axe") return;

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
    if (tree.hits < 3) {
      shake(this, tree.image);
      return;
    }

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

    for (let wood = 0; wood < 3; wood++) {
      this.spawnWoodPickup(tree.x + (wood - 1) * 8, tree.y - 5 + (wood % 2) * 4);
    }
    this.setInteractionMessage("Tree chopped! Pick up the 3 wood nearby.");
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

  private spawnCoinPickup(x: number, y: number, amount: number) {
    const sprite = this.add.graphics();
    sprite.fillStyle(0xd6a832).fillCircle(0, 0, 5);
    sprite.lineStyle(1, 0xffe184).strokeCircle(0, 0, 5);
    sprite.fillStyle(0xffe184).fillRect(-1, -3, 2, 6);
    sprite.setPosition(x, y).setDepth(y + 1);
    const label = this.add
      .text(x, y - 10, String(amount), {
        fontFamily: "monospace",
        fontSize: "7px",
        color: "#ffe08a",
        stroke: "#202018",
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(y + 2);
    this.coinPickups.push({ sprite, label, amount });
  }

  private updateCoinPickups() {
    this.coinPickups = this.coinPickups.filter((pickup) => {
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, pickup.sprite.x, pickup.sprite.y) >= 14) {
        return true;
      }

      this.registry.set("coins", changeCoins(this.registry.get("coins"), pickup.amount));
      pickup.sprite.destroy();
      pickup.label.destroy();
      setHudLine("moneyPickup", `+${pickup.amount} coins`, {
        x: 400,
        y: 510,
        originX: 0.5,
        originY: 0.5,
        fontSize: 12,
        color: "#ffe08a",
        background: "#1d2924",
        padding: 5,
      });
      this.time.delayedCall(1400, () => setHudLineVisible("moneyPickup", false));
      return false;
    });
  }

  private spawnWoodPickup(x: number, y: number) {
    const sprite = this.add.graphics();
    sprite.fillStyle(0x885230).fillRect(-5, -2, 10, 4);
    sprite.fillStyle(0xc28b52).fillCircle(5, 0, 2);
    sprite.lineStyle(1, 0x704126).strokeCircle(5, 0, 1);
    sprite.setPosition(x, y).setDepth(y + 1);
    this.woodPickups.push(sprite);
  }

  private updateWoodPickups() {
    this.woodPickups = this.woodPickups.filter((pickup) => {
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, pickup.x, pickup.y) >= 12) {
        return true;
      }

      const inventory = readInventory(this.registry.get("inventory"));
      this.registry.set("inventory", addInventoryItem(inventory, "wood"));
      pickup.destroy();
      this.setInteractionMessage("Picked up 1 wood.");
      return false;
    });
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
    for (let i = 0; i < 24; i++) {
      let tileX = 0;
      let tileY = 0;
      for (let attempt = 0; attempt < 100; attempt++) {
        tileX = rng.between(4, WORLD_COLS - 4);
        tileY = rng.between(4, WORLD_ROWS - 4);
        if (!isWaterTile(tileX, tileY) && !isBridgeTile(tileX, tileY)) break;
      }
      const x = tileX * TILE;
      const y = tileY * TILE;
      const kind = Phaser.Utils.Array.GetRandom(kinds);
      const enemy = new Enemy(this, x, y, kind);
      this.fx.addShadow(enemy.sprite, 14, 8);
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

  private buildOceanAndIslands() {
    const water = this.add.graphics().setDepth(0.2);
    const oceanX = OCEAN.x * TILE;
    const oceanY = OCEAN.y * TILE;
    const oceanWidth = OCEAN.width * TILE;
    const oceanHeight = OCEAN.height * TILE;
    water.fillStyle(0x16465b).fillRect(oceanX, oceanY, oceanWidth, oceanHeight);
    water.fillStyle(0x22647a, 0.75);
    for (let row = 1; row < OCEAN.height; row += 5) {
      water.fillRect(oceanX + TILE, oceanY + row * TILE, oceanWidth - TILE * 2, 2);
    }

    this.fx.addWaterGlints(
      { x: oceanX, y: oceanY, width: oceanWidth, height: oceanHeight },
      900,
      (x, y) => isWaterTile(Math.floor(x / TILE), Math.floor(y / TILE)),
      0.25,
    );

    const land = this.add.graphics().setDepth(1);
    for (const island of ISLANDS) {
      this.fx.addShoreFoam(
        (island.x + 0.5) * TILE,
        (island.y + 0.5) * TILE + 2,
        (island.radiusX * 2 + 3) * TILE,
        (island.radiusY * 2 + 3) * TILE,
        0.3,
      );
      const centerX = (island.x + 0.5) * TILE;
      const centerY = (island.y + 0.5) * TILE;
      land.fillStyle(0x755339).fillEllipse(
        centerX,
        centerY + 2,
        (island.radiusX * 2 + 3) * TILE,
        (island.radiusY * 2 + 3) * TILE,
      );
      land.fillStyle(0xc5a66c).fillEllipse(
        centerX,
        centerY,
        (island.radiusX * 2 + 1) * TILE,
        (island.radiusY * 2 + 1) * TILE,
      );
      land.fillStyle(0x47724b).fillEllipse(
        centerX,
        centerY - 1,
        (island.radiusX * 2 - 3) * TILE,
        (island.radiusY * 2 - 3) * TILE,
      );
    }

    for (const bridge of BRIDGES) {
      const fromX = (bridge.fromX + 0.5) * TILE;
      const fromY = (bridge.fromY + 0.5) * TILE;
      const toX = (bridge.toX + 0.5) * TILE;
      const toY = (bridge.toY + 0.5) * TILE;
      const dx = toX - fromX;
      const dy = toY - fromY;
      const length = Math.hypot(dx, dy);
      const normalX = (-dy / length) * TILE * 1.4;
      const normalY = (dx / length) * TILE * 1.4;
      const bridgeGraphics = this.add.graphics().setDepth(Math.min(fromY, toY) - TILE);
      bridgeGraphics.lineStyle(TILE * 3, 0x50331f, 1).lineBetween(fromX, fromY, toX, toY);
      bridgeGraphics.lineStyle(TILE * 2.45, 0x98633b, 1).lineBetween(fromX, fromY, toX, toY);
      bridgeGraphics.lineStyle(2, 0xd8ad68, 0.9);
      for (let progress = 0.08; progress < 1; progress += 0.12) {
        const x = Phaser.Math.Linear(fromX, toX, progress);
        const y = Phaser.Math.Linear(fromY, toY, progress);
        bridgeGraphics.lineBetween(x - normalX, y - normalY, x + normalX, y + normalY);
      }
    }

    for (let tileY = OCEAN.y; tileY < OCEAN.y + OCEAN.height; tileY++) {
      let runStart = -1;
      for (let tileX = OCEAN.x; tileX <= OCEAN.x + OCEAN.width; tileX++) {
        const isWater = tileX < OCEAN.x + OCEAN.width && isWaterTile(tileX, tileY);
        if (isWater && runStart < 0) runStart = tileX;
        if ((!isWater || tileX === OCEAN.x + OCEAN.width) && runStart >= 0) {
          const width = (tileX - runStart) * TILE;
          this.addSolid(runStart * TILE + width / 2, (tileY + 0.5) * TILE, width, TILE);
          runStart = -1;
        }
      }
    }
  }

  private getVillagePaths(
    buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint }>,
  ): VillagePath[] {
    const paths: VillagePath[] = [
      { x: 5, y: 16, width: 70, height: 2 },
      { x: 5, y: 32, width: 70, height: 2 },
      { x: 5, y: 48, width: 70, height: 2 },
      { x: 73, y: 49, width: 6, height: 8 },
      { x: 39, y: 16, width: 2, height: 34 },
      { x: 34, y: 22, width: 3, height: 11 },
    ];

    for (const spot of buildingSpots) {
      const doorY = spot.y + spot.type.length - 1;
      const nextRoadY = [16, 32, 48].find((roadY) => roadY >= doorY) ?? 48;
      paths.push({
        x: spot.x + 3,
        y: doorY,
        width: 3,
        height: nextRoadY - doorY + 2,
      });
    }

    return paths;
  }

  private buildVillagePaths(paths: VillagePath[]) {
    const tiles = new Set<string>();
    for (const path of paths) {
      for (let y = path.y; y < path.y + path.height; y++) {
        for (let x = path.x; x < path.x + path.width; x++) {
          tiles.add(`${x},${y}`);
        }
      }
    }

    const colors = [0x765034, 0x805a3b, 0x896142, 0x704a30];
    const rng = new Phaser.Math.RandomDataGenerator(["village-path-seed"]);
    const ground = this.add.graphics().setDepth(1);
    for (const tile of tiles) {
      const [x, y] = tile.split(",").map(Number);
      ground.fillStyle(colors[rng.between(0, colors.length - 1)], 1);
      ground.fillRect(x * TILE, y * TILE, TILE, TILE);
      if (rng.frac() < 0.55) {
        ground.fillStyle(0x9a704a, 0.7);
        ground.fillRect(x * TILE + rng.between(3, 11), y * TILE + rng.between(4, 12), 2, 2);
      }
    }

    // Darker worn rim where the dirt meets grass, with a lighter lip on top.
    for (const tile of tiles) {
      const [x, y] = tile.split(",").map(Number);
      const px = x * TILE;
      const py = y * TILE;
      if (!tiles.has(`${x},${y - 1}`)) {
        ground.fillStyle(0x5a3b25, 0.9).fillRect(px, py, TILE, 2);
      }
      if (!tiles.has(`${x},${y + 1}`)) {
        ground.fillStyle(0xa98058, 0.8).fillRect(px, py + TILE - 2, TILE, 1);
        ground.fillStyle(0x5a3b25, 0.9).fillRect(px, py + TILE - 1, TILE, 1);
      }
      if (!tiles.has(`${x - 1},${y}`)) {
        ground.fillStyle(0x5a3b25, 0.9).fillRect(px, py, 1, TILE);
      }
      if (!tiles.has(`${x + 1},${y}`)) {
        ground.fillStyle(0x5a3b25, 0.9).fillRect(px + TILE - 1, py, 1, TILE);
      }
    }
  }

  private buildTrees(
    buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint }>,
    extraExclusions: Array<{ x: number; y: number; width: number; height: number }> = [],
  ) {
    const rng = new Phaser.Math.RandomDataGenerator(["tree-seed"]);
    const types = [TT.treeGreen, TT.treeGreen, TT.treeAutumn, TT.bush];
    const treeCount = Math.floor(WORLD_COLS * WORLD_ROWS * 0.01875);
    for (let i = 0; i < treeCount; i++) {
      const tileX = rng.between(1, WORLD_COLS - 2);
      const tileY = rng.between(1, WORLD_ROWS - 2);
      if (!this.isOpenGround(tileX, tileY, buildingSpots, extraExclusions)) continue;

      const x = tileX * TILE + TILE / 2;
      const y = tileY * TILE + TILE / 2;
      const frame = Phaser.Utils.Array.GetRandom(types);
      const tree = this.add.image(x, y, "tiny-town", frame);
      tree.setOrigin(0.5, 0.85);
      tree.setDepth(y);
      this.fx.addShadow(tree, frame === TT.bush ? 14 : 18, 1);
      const solid = this.addSolid(x, y - TILE * 0.35, TILE, TILE);
      this.trees.push({ image: tree, solid, x, y, hits: 0 });
    }
  }

  private isOpenGround(
    tileX: number,
    tileY: number,
    buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint }>,
    extraExclusions: Array<{ x: number; y: number; width: number; height: number }>,
  ) {
    if (isWaterTile(tileX, tileY) || isBridgeTile(tileX, tileY)) return false;
    const overlapsBuilding = buildingSpots.some(
      (spot) =>
        tileX >= spot.x - 1 &&
        tileX <= spot.x + spot.type[0].length &&
        tileY >= spot.y - 1 &&
        tileY <= spot.y + spot.type.length,
    );
    if (overlapsBuilding) return false;
    return !extraExclusions.some(
      (exclusion) =>
        tileX >= exclusion.x &&
        tileX < exclusion.x + exclusion.width &&
        tileY >= exclusion.y &&
        tileY < exclusion.y + exclusion.height,
    );
  }

  private buildRocks() {
    const placements = [
      { x: 7, y: 58 },
      { x: 72, y: 60 },
      { x: 76, y: 68 },
      { x: 101, y: 94 },
      { x: 136, y: 82 },
      { x: 171, y: 100 },
      { x: 149, y: 131 },
      { x: 154, y: 125 },
      ...MINE_ROCKS,
    ];

    for (const { x, y } of placements) {
      if (isWaterTile(x, y) || isBridgeTile(x, y)) continue;
      const worldX = (x + 0.5) * TILE;
      const worldY = (y + 0.5) * TILE;
      if (this.trees.some((tree) => Phaser.Math.Distance.Between(worldX, worldY, tree.x, tree.y) < TILE * 1.5)) {
        continue;
      }

      const sprite = this.add
        .ellipse(worldX, worldY, 11, 9, 0x727978)
        .setStrokeStyle(1, 0x41494b)
        .setDepth(worldY);
      this.physics.add.existing(sprite, true);
      this.fx.addShadow(sprite, 15, 4);
      this.rocks.push({ sprite, thrown: false });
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
    this.fx.addPondSparkles(this.pondX, this.pondY, this.pondWidth, this.pondHeight, this.pondY - 1);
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
    this.fx.addStaticShadow(this.craftingTableX, this.craftingTableY + 13, 40);
    this.addSolid(this.craftingTableX, this.craftingTableY + 4, 28, 18);

    const bonfires = readInventory(this.registry.get("inventory")).bonfire;
    for (let index = 0; index < bonfires; index++) this.drawBonfire(index);
  }

  private buildMarket(tileX: number, tileY: number) {
    const x = tileX * TILE;
    const y = tileY * TILE;
    const stall = this.add.graphics();

    stall.fillStyle(0x51341f, 1).fillRect(x + 21, y - 8, 38, 11);
    stall.lineStyle(1, 0xd7b779, 1).strokeRect(x + 21, y - 8, 38, 11);
    stall.fillStyle(0x51341f, 1).fillRect(x + 5, y + 20, 70, 23);
    stall.fillStyle(0x684329, 1).fillRect(x + 9, y + 22, 62, 18);

    for (let stripe = 0; stripe < 5; stripe++) {
      stall.fillStyle(stripe % 2 === 0 ? 0xb64c3c : 0xf0d49a, 1);
      stall.fillRect(x + 4 + stripe * 15, y + 1, 15, 19);
    }

    stall.fillStyle(0x5a3925, 1);
    stall.fillRect(x + 2, y + 18, 76, 4);
    stall.fillRect(x + 8, y + 18, 4, 25);
    stall.fillRect(x + 68, y + 18, 4, 25);
    stall.fillStyle(0xb17a45, 1).fillRect(x + 8, y + 27, 64, 5);
    stall.fillStyle(0x75492d, 1).fillRect(x + 9, y + 32, 62, 10);

    const produce = [
      { x: 18, color: 0xc94435 },
      { x: 28, color: 0xe7bd4c },
      { x: 40, color: 0x72954c },
      { x: 52, color: 0xc94435 },
      { x: 62, color: 0xe7bd4c },
    ];
    for (const item of produce) {
      stall.fillStyle(0x49301f, 1).fillRect(x + item.x - 4, y + 23, 8, 5);
      stall.fillStyle(item.color, 1).fillCircle(x + item.x, y + 22, 3);
    }

    stall.setDepth(y + 43);
    this.add
      .text(x + TILE * 2.5, y - 7, "MARKET", {
        fontFamily: "monospace",
        fontSize: "7px",
        color: "#fff2b3",
      })
      .setOrigin(0.5, 0)
      .setDepth(y + 44);
    this.addSolid(x + TILE * 2.5, y + 37, 62, 12);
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
    this.tweens.add({
      targets: fire,
      alpha: { from: 0.85, to: 1 },
      duration: 120,
      yoyo: true,
      repeat: -1,
      ease: "Stepped",
      easeParams: [2],
    });
    this.fx.addFire(x, y - 4, y + 8);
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

  private spawnNpc(
    x: number,
    y: number,
    frame: number,
    name?: string,
    activity: "wander" | "fishing" | "chopping" | "idle" = "wander",
    questId?: SideQuestId,
    lines?: string[],
  ) {
    const npc = this.physics.add.sprite(x, y, "tiny-dungeon", frame);
    npc.setCollideWorldBounds(true);
    npc.setSize(8, 8);
    npc.setOffset(4, 6);
    npc.setDepth(y);
    this.fx.addShadow(npc, 14, 8);
    const role = name === "Market Keeper" ? "shopkeeper" : activity;
    let activityGraphics: Phaser.GameObjects.Graphics | undefined;
    let propGraphics: Phaser.GameObjects.Graphics | undefined;

    let fishing: { bobberX: number; bobberY: number; dirX: number; nextBite: number; biteUntil: number } | undefined;
    if (role === "fishing") {
      // Cast the line from the bank into the pond, toward its middle.
      const angle = Phaser.Math.Angle.Between(x, y, this.pondX, this.pondY);
      const bobberX = x + Math.cos(angle) * 34;
      const bobberY = y + 4 + Math.sin(angle) * 26;
      const dirX = Math.abs(Math.cos(angle)) < 0.3 ? 1 : Math.sign(Math.cos(angle));
      npc.setFlipX(dirX < 0);
      const nextBite = this.time.now + Phaser.Math.Between(2500, 7000);
      fishing = { bobberX, bobberY, dirX, nextBite, biteUntil: nextBite + 1300 };
      activityGraphics = this.add.graphics().setDepth(Math.max(y, bobberY) + 2);
      propGraphics = this.add.graphics().setDepth(this.pondY - 1);
    } else if (role === "chopping") {
      propGraphics = this.add.graphics().setPosition(x + 12, y + 8).setDepth(y + 2);
      propGraphics.fillStyle(0x75492d).fillRect(-7, -3, 14, 6);
      propGraphics.fillStyle(0xc28b52).fillCircle(-6, 0, 3);
      activityGraphics = this.add.graphics().setPosition(x + 7, y - 2).setDepth(y + 3);
      activityGraphics.lineStyle(3, 0x80502e).lineBetween(0, -6, 3, 7);
      activityGraphics.fillStyle(0xc8d4d8).fillTriangle(-3, -7, 5, -8, 2, -2);
    }

    this.townspeople.push({
      sprite: npc,
      homeX: x,
      homeY: y,
      nextMove: role === "wander" ? this.time.now + Phaser.Math.Between(500, 2500) : Number.POSITIVE_INFINITY,
      name:
        name ??
        (frame === TD.elder
          ? "Elder Moss"
          : frame === TD.wizard
            ? "Green Seer"
            : frame === TD.girl
              ? "Mira"
              : "Rowan"),
      dialogue: lines ??
        (name === "Market Keeper"
          ? ["Welcome to the Greenmeadow market!", "Press E to buy food or F to sell a fish."]
          : role === "fishing"
            ? ["The fish are biting today!", "Grab a rod and try the pond yourself."]
            : role === "chopping"
              ? ["I am practicing on this log.", "Don't worry, I never chop the village trees."]
              : this.getNpcDialogue(frame)),
      activity: role,
      questId,
      activityGraphics,
      propGraphics,
      fishing,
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
    return ["Welcome to Greenmeadow.", "The market stalls are open; stop by for a visit."];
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

  private getSideQuestLine(questId: SideQuestId): string {
    const quest = getSideQuest(questId);
    const details: Record<
      SideQuestId,
      {
        item: "fish" | "wood";
        needed: number;
        reward: number;
        completed: string;
        given: string;
        waiting: (count: number) => string;
      }
    > = {
      islandFish: {
        item: "fish",
        needed: 2,
        reward: 12,
        completed: "Thank you for the fish! The island pantry is full again.",
        given: "Could you bring me 2 fish for the island pantry? I'll pay you 12 coins.",
        waiting: (count) => `The pantry still needs fish. You have ${count} of 2.`,
      },
      lighthouseWood: {
        item: "wood",
        needed: 4,
        reward: 10,
        completed: "The lighthouse is shining bright again. Thanks for the timber!",
        given: "The lighthouse needs repairs. Bring me 4 wood and I'll pay you 10 coins.",
        waiting: (count) => `The lighthouse still needs timber. You have ${count} of 4 wood.`,
      },
      meadowWood: {
        item: "wood",
        needed: 3,
        reward: 8,
        completed: "The meadow trail is clear now. Thanks for bringing the wood!",
        given: "Help me clear the meadow trail. Bring me 3 wood and I'll pay you 8 coins.",
        waiting: (count) => `The trail still needs wood. You have ${count} of 3.`,
      },
    };
    const questDetails = details[questId];
    if (quest.completed) return questDetails.completed;

    const inventory = readInventory(this.registry.get("inventory"));
    const itemCount = inventory[questDetails.item];
    if (!quest.given) {
      markSideQuestGiven(questId);
      return questDetails.given;
    }

    if (itemCount < questDetails.needed) return questDetails.waiting(itemCount);

    this.registry.set("inventory", {
      ...inventory,
      [questDetails.item]: itemCount - questDetails.needed,
    });
    this.registry.set("coins", changeCoins(this.registry.get("coins"), questDetails.reward));
    markSideQuestCompleted(questId);
    playQuestComplete();
    return `Wonderful! Here are ${questDetails.reward} coins for your help.`;
  }

  private updateFisher(
    npc: Phaser.Physics.Arcade.Sprite,
    fishing: { bobberX: number; bobberY: number; dirX: number; nextBite: number; biteUntil: number },
    line: Phaser.GameObjects.Graphics,
    ripples: Phaser.GameObjects.Graphics,
  ) {
    const now = this.time.now;
    if (now >= fishing.biteUntil) {
      this.landNpcCatch(npc, fishing.bobberX, fishing.bobberY);
      fishing.nextBite = now + Phaser.Math.Between(6000, 12000);
      fishing.biteUntil = fishing.nextBite + 1300;
    }
    const biting = now >= fishing.nextBite;
    const bob = biting ? 1.5 + Math.sin(now / 45) * 1.5 : Math.sin(now / 520);
    const bobberY = fishing.bobberY + bob;

    // Rod from the villager's hands, bending when a fish bites.
    const handX = npc.x + fishing.dirX * 4;
    const handY = npc.y + 1;
    const tipX = handX + fishing.dirX * 9;
    const tipY = handY - (biting ? 6 : 10);
    line.clear();
    line.lineStyle(2, 0x80502e, 1).lineBetween(handX, handY, tipX, tipY);
    line.lineStyle(1, 0xe8e2cc, 0.85).lineBetween(tipX, tipY, fishing.bobberX, bobberY - 1);
    line.fillStyle(0xffffff, 1).fillRect(fishing.bobberX - 1.5, bobberY - 2, 3, 2);
    line.fillStyle(0xd9342b, 1).fillRect(fishing.bobberX - 1.5, bobberY, 3, 1.5);

    // Rings spreading from the bobber, faster during a bite.
    ripples.clear();
    const period = biting ? 450 : 1600;
    for (const offset of [0, 0.5]) {
      const p = ((now / period) + offset) % 1;
      ripples.lineStyle(1, 0xd6f0f2, (1 - p) * 0.8);
      ripples.strokeEllipse(fishing.bobberX, fishing.bobberY + 1.5, 4 + p * 12, 2 + p * 5);
    }
  }

  /** A fish leaps from the pond into the villager's hands. */
  private landNpcCatch(npc: Phaser.Physics.Arcade.Sprite, fromX: number, fromY: number) {
    const fish = this.add.graphics().setDepth(npc.y + 5);
    const color = Phaser.Utils.Array.GetRandom([0xe8833a, 0xb9c8d0, 0xd8b44a]);
    fish.fillStyle(color, 1).fillEllipse(0, 0, 8, 4);
    fish.fillTriangle(-4, 0, -7, -3, -7, 3);
    fish.fillStyle(0x202020, 1).fillRect(2, -1, 1, 1);
    fish.setPosition(fromX, fromY);

    for (let i = 0; i < 6; i++) {
      const drop = this.add.rectangle(fromX, fromY, 1.5, 1.5, 0xd6f0f2).setDepth(this.pondY);
      this.tweens.add({
        targets: drop,
        x: fromX + Phaser.Math.Between(-8, 8),
        y: fromY - Phaser.Math.Between(4, 10),
        alpha: 0,
        duration: 420,
        ease: "Quad.easeOut",
        onComplete: () => drop.destroy(),
      });
    }

    const toX = npc.x;
    const toY = npc.y - 10;
    const arc = { t: 0 };
    this.tweens.add({
      targets: arc,
      t: 1,
      duration: 650,
      ease: "Sine.easeInOut",
      onUpdate: () => {
        const x = Phaser.Math.Linear(fromX, toX, arc.t);
        const y = Phaser.Math.Linear(fromY, toY, arc.t) - Math.sin(arc.t * Math.PI) * 22;
        fish.setPosition(x, y);
        fish.setRotation(Math.sin(arc.t * 18) * 0.5);
      },
      onComplete: () => {
        this.tweens.add({ targets: fish, alpha: 0, y: toY - 4, duration: 500, delay: 500, onComplete: () => fish.destroy() });
      },
    });

    const label = this.add
      .text(npc.x, npc.y - 16, "Caught one!", {
        fontFamily: "monospace",
        fontSize: "7px",
        color: "#fff6c8",
        stroke: "#202018",
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(npc.y + 6)
      .setAlpha(0);
    this.tweens.add({
      targets: label,
      alpha: 1,
      y: npc.y - 22,
      duration: 300,
      delay: 600,
      yoyo: true,
      hold: 900,
      onComplete: () => label.destroy(),
    });
  }

  private updateTownspeople() {
    for (const townsperson of this.townspeople) {
      const npc = townsperson.sprite;

      if (townsperson.activity === "shopkeeper" || townsperson.activity === "idle") {
        npc.setVelocity(0, 0);
      } else if (townsperson.activity === "fishing" && townsperson.fishing) {
        npc.setVelocity(0, 0);
        this.updateFisher(townsperson.sprite, townsperson.fishing, townsperson.activityGraphics!, townsperson.propGraphics!);
      } else if (townsperson.activity === "chopping") {
        npc.setVelocity(0, 0);
        const phase = this.time.now / 240;
        townsperson.activityGraphics?.setRotation(Math.max(0, Math.sin(phase)) * 0.7);
        townsperson.propGraphics?.setAlpha(0.65 + Math.abs(Math.sin(phase)) * 0.35);
      } else if (this.time.now >= townsperson.nextMove) {
        const distanceFromHome = Phaser.Math.Distance.Between(
          npc.x,
          npc.y,
          townsperson.homeX,
          townsperson.homeY,
        );

        if (distanceFromHome > TILE * 5) {
          const angle = Phaser.Math.Angle.Between(npc.x, npc.y, townsperson.homeX, townsperson.homeY);
          npc.setVelocity(Math.cos(angle) * 26, Math.sin(angle) * 26);
        } else if (Phaser.Math.FloatBetween(0, 1) < 0.3) {
          npc.setVelocity(0, 0);
        } else {
          const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
          npc.setVelocity(Math.cos(angle) * 26, Math.sin(angle) * 26);
        }

        townsperson.nextMove = this.time.now + Phaser.Math.Between(900, 2600);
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
      const rodSelected = INVENTORY_ITEMS[this.selectedItemIndex].id === "fishingRod";
      const hasRod =
        readInventory(this.registry.get("inventory")).fishingRod > 0 || rodSelected;
      const fishBiting = this.fishSpot !== undefined;
      this.promptText
        .setText(
          showingMessage
            ? this.interactionMessage
            : !hasRod
              ? "You need a fishing rod to fish"
              : !rodSelected
                ? "Select your fishing rod to fish"
              : fishBiting
                ? "Bubbles! Press E to catch a fish"
                : "Wait for bubbles to fish",
        )
        .setVisible(true);
      this.dialogueText.setVisible(false);
      if (
        !showingMessage &&
        hasRod &&
        rodSelected &&
        fishBiting &&
        !this.player.isDead &&
        Phaser.Input.Keyboard.JustDown(this.talkKey)
      ) {
        this.fishAtPond();
      }
      return;
    }

    const nearbyTree = this.trees.find(
      (tree) => Phaser.Math.Distance.Between(this.player.x, this.player.y, tree.x, tree.y) < TILE * 2,
    );
    const nearbyRock = this.rocks.find(
      (rock) =>
        !rock.thrown &&
        rock.sprite.active &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, rock.sprite.x, rock.sprite.y) < TILE * 1.5,
    );
    if (nearbyRock) {
      this.promptText.setText("E  Pick up rock").setVisible(true);
      this.dialogueText.setVisible(false);
      if (!this.player.isDead && Phaser.Input.Keyboard.JustDown(this.talkKey)) {
        this.rocks = this.rocks.filter((rock) => rock !== nearbyRock);
        nearbyRock.sprite.destroy();
        const inventory = addInventoryItem(readInventory(this.registry.get("inventory")), "rock");
        this.registry.set("inventory", inventory);
        this.setInteractionMessage("Rock picked up! Select Rock with - and press SPACE to throw it.");
      }
      return;
    }

    if (nearbyTree) {
      const axeSelected = INVENTORY_ITEMS[this.selectedItemIndex].id === "axe";
      const hasAxe = readInventory(this.registry.get("inventory")).axe > 0 || axeSelected;
      this.promptText
        .setText(!hasAxe ? "You need an axe to chop trees" : axeSelected ? "SPACE / click  Chop tree" : "Select your axe to chop trees")
        .setVisible(true);
      this.dialogueText.setVisible(false);
      return;
    }

    let nearby:
      | {
          sprite: Phaser.Physics.Arcade.Sprite;
          name: string;
          dialogue: string[];
          questId?: SideQuestId;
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

    if (nearby.name === "Market Keeper") {
      const coins = getCoins(this.registry.get("coins"));
      setHudLine("prompt", `E Buy Food (5 coins) · F Sell Fish (4 coins) · You have ${coins}`, {
        x: 400,
        y: 540,
        originX: 0.5,
        originY: 0.5,
        fontSize: 11,
        color: "#fffbe3",
        background: "#263b32",
        padding: 6,
      });
      setHudLineVisible("dialogue", false);
      if (Phaser.Input.Keyboard.JustDown(this.talkKey)) this.buyMarketFood();
      if (Phaser.Input.Keyboard.JustDown(this.shopSellKey)) this.sellMarketFish();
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
        nearby.questId
          ? this.getSideQuestLine(nearby.questId)
          : nearby.name === "Elder Moss"
            ? this.getElderMossLine()
            : Phaser.Utils.Array.GetRandom(nearby.dialogue);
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

  private buyMarketFood() {
    const coins = getCoins(this.registry.get("coins"));
    if (coins < 5) {
      this.showMarketMessage("You need 5 coins to buy food.");
      return;
    }
    this.registry.set("coins", changeCoins(coins, -5));
    const inventory = addInventoryItem(readInventory(this.registry.get("inventory")), "food");
    this.registry.set("inventory", inventory);
    this.showMarketMessage("You bought food for 5 coins.");
  }

  private sellMarketFish() {
    const inventory = readInventory(this.registry.get("inventory"));
    if (inventory.fish < 1) {
      this.showMarketMessage("Bring me a fish and I'll pay 4 coins.");
      return;
    }
    this.registry.set("inventory", removeInventoryItem(inventory, "fish"));
    this.registry.set("coins", changeCoins(this.registry.get("coins"), 4));
    this.showMarketMessage("You sold a fish for 4 coins.");
  }

  private throwRock() {
    const inventory = readInventory(this.registry.get("inventory"));
    if (inventory.rock === 0) {
      this.setInteractionMessage("Pick up a rock first.");
      return;
    }

    const directions: Record<string, { x: number; y: number }> = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 },
    };
    const direction = directions[this.player.facing];
    const x = this.player.x + direction.x * 12;
    const y = this.player.y + direction.y * 12;
    const sprite = this.add
      .ellipse(x, y, 11, 9, 0x727978)
      .setStrokeStyle(1, 0x41494b)
      .setDepth(y + 1);
    const rock: RockResource = { sprite, thrown: true };
    this.rocks.push(rock);
    this.physics.add.existing(sprite);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCollideWorldBounds(true);
    body.setVelocity(direction.x * 190, direction.y * 190);
    this.physics.add.collider(sprite, this.solids, () => {
      body.setVelocity(0, 0);
      rock.thrown = false;
    });
    this.time.delayedCall(700, () => {
      if (!sprite.active) return;
      body.setVelocity(0, 0);
      rock.thrown = false;
    });

    this.registry.set("inventory", removeInventoryItem(inventory, "rock"));
    this.setInteractionMessage("Rock thrown! You can pick it up again after it lands.");
  }

  private showMarketMessage(message: string) {
    setHudLine("dialogue", `Market Keeper: ${message}`, {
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
    this.time.delayedCall(2400, () => setHudLineVisible("dialogue", false));
  }

  private updateFishBubbles() {
    if (this.fishSpot) {
      if (this.time.now < this.fishBubblesUntil) return;
      this.clearFishBubbles();
      this.nextFishBubblesAt = this.time.now + Phaser.Math.Between(2500, 5000);
      return;
    }

    if (this.time.now < Math.max(this.nextFishAt, this.nextFishBubblesAt)) return;

    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const radius = Math.sqrt(Phaser.Math.FloatBetween(0, 1));
    const fishSpot = {
      x: this.pondX + Math.cos(angle) * this.pondWidth * 0.3 * radius,
      y: this.pondY + Math.sin(angle) * this.pondHeight * 0.28 * radius,
    };
    this.fishSpot = fishSpot;

    const offsets = [{ x: -5, y: 1 }, { x: 2, y: -3 }, { x: 7, y: 4 }];
    this.fishBubbles = offsets.map((offset) => {
      const bubble = this.add
        .circle(fishSpot.x + offset.x, fishSpot.y + offset.y, 2, 0xb9f1f1, 0.85)
        .setDepth(this.pondY + 1);
      this.tweens.add({
        targets: bubble,
        y: bubble.y - 7,
        alpha: 0.2,
        duration: Phaser.Math.Between(450, 750),
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
      return bubble;
    });
    this.fishBubblesUntil = this.time.now + 6000;
  }

  private clearFishBubbles() {
    for (const bubble of this.fishBubbles) bubble.destroy();
    this.fishBubbles = [];
    this.fishSpot = undefined;
  }

  private fishAtPond() {
    if (!this.fishSpot) {
      this.setInteractionMessage("Wait for bubbles; they mean fish are biting.");
      return;
    }
    if (this.time.now < this.nextFishAt) {
      this.setInteractionMessage("Wait a moment before fishing again.");
      return;
    }
    const inventory = addInventoryItem(readInventory(this.registry.get("inventory")), "fish");
    this.registry.set("inventory", inventory);
    this.nextFishAt = this.time.now + 1800;
    this.clearFishBubbles();
    this.nextFishBubblesAt = this.nextFishAt + Phaser.Math.Between(2000, 4500);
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
    marketSpot: { x: number; y: number },
    villagePaths: VillagePath[],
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

    this.mapPanel.fillStyle(0x16465b, 1).fillRect(
      mapX + (OCEAN.x / WORLD_COLS) * mapWidth,
      mapY + (OCEAN.y / WORLD_ROWS) * mapHeight,
      (OCEAN.width / WORLD_COLS) * mapWidth,
      (OCEAN.height / WORLD_ROWS) * mapHeight,
    );
    for (const island of ISLANDS) {
      this.mapPanel.fillStyle(0xc5a66c, 1).fillEllipse(
        mapX + (island.x / WORLD_COLS) * mapWidth,
        mapY + (island.y / WORLD_ROWS) * mapHeight,
        ((island.radiusX * 2) / WORLD_COLS) * mapWidth,
        ((island.radiusY * 2) / WORLD_ROWS) * mapHeight,
      );
      this.mapPanel.fillStyle(0x47724b, 1).fillEllipse(
        mapX + (island.x / WORLD_COLS) * mapWidth,
        mapY + (island.y / WORLD_ROWS) * mapHeight,
        ((island.radiusX * 1.5) / WORLD_COLS) * mapWidth,
        ((island.radiusY * 1.5) / WORLD_ROWS) * mapHeight,
      );
    }
    this.mapPanel.lineStyle(2, 0x98633b, 1);
    for (const bridge of BRIDGES) {
      this.mapPanel.lineBetween(
        mapX + (bridge.fromX / WORLD_COLS) * mapWidth,
        mapY + (bridge.fromY / WORLD_ROWS) * mapHeight,
        mapX + (bridge.toX / WORLD_COLS) * mapWidth,
        mapY + (bridge.toY / WORLD_ROWS) * mapHeight,
      );
    }

    for (const feature of SOUTH_MAP_FEATURES) {
      this.mapPanel.fillStyle(feature.color, 1).fillRect(
        mapX + (feature.x / WORLD_COLS) * mapWidth,
        mapY + (feature.y / WORLD_ROWS) * mapHeight,
        Math.max(1, (feature.width / WORLD_COLS) * mapWidth),
        Math.max(1, (feature.height / WORLD_ROWS) * mapHeight),
      );
    }
    this.mapPanel.fillStyle(0x805a3b, 1);
    for (const path of villagePaths) {
      this.mapPanel.fillRect(
        mapX + (path.x / WORLD_COLS) * mapWidth,
        mapY + (path.y / WORLD_ROWS) * mapHeight,
        (path.width / WORLD_COLS) * mapWidth,
        (path.height / WORLD_ROWS) * mapHeight,
      );
    }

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
    this.mapPanel.fillStyle(0xf0d49a, 1).fillRect(
      mapX + (marketSpot.x / WORLD_COLS) * mapWidth,
      mapY + (marketSpot.y / WORLD_ROWS) * mapHeight,
      6,
      4,
    );
    this.mapPanel.setScrollFactor(0).setDepth(200010).setVisible(true);

    this.mapLabel = this.add
      .text(panelX + 7, panelY + 4, "WORLD MAP", {
        fontFamily: "monospace",
        fontSize: "9px",
        color: "#fff2b3",
      })
      .setScrollFactor(0)
      .setDepth(200011)
      .setVisible(true);

    this.mapMarker = this.add.graphics().setScrollFactor(0).setDepth(200012).setVisible(true);
    this.updateMiniMapMarker(mapX, mapY, mapWidth, mapHeight);
    this.cameras.main.ignore([this.mapPanel, this.mapLabel, this.mapMarker]);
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
    updateInventoryModal({
      visible: false,
      page: this.inventoryPage,
      inventory: readInventory(this.registry.get("inventory")),
      coins: getCoins(this.registry.get("coins")),
      selectedIndex: this.selectedItemIndex,
      armorEquipped: this.registry.get("armorEquipped") === true,
      shieldRaised: this.player.isShieldRaised,
      saveStatus: this.saveStatus,
    });
  }

  private updateInventoryScreen(): boolean {
    if (Phaser.Input.Keyboard.JustDown(this.inventoryKey)) {
      if (this.inventoryOpen) {
        this.closeInventory();
      } else {
        this.inventoryOpen = true;
        this.inventoryPage = "equipment";
        this.player.sprite.setVelocity(0, 0);
        this.player.clearAttackRequest();
        this.physics.world.pause();
      }
    }

    if (!this.inventoryOpen) return false;
    if (Phaser.Input.Keyboard.JustDown(this.inventoryCloseKey)) {
      this.closeInventory();
      return true;
    }
    if (Phaser.Input.Keyboard.JustDown(this.inventoryLeftKey)) {
      this.inventoryPage = "equipment";
    }
    if (Phaser.Input.Keyboard.JustDown(this.inventoryRightKey)) {
      this.inventoryPage = "save";
    }

    updateInventoryModal({
      visible: true,
      page: this.inventoryPage,
      inventory: readInventory(this.registry.get("inventory")),
      coins: getCoins(this.registry.get("coins")),
      selectedIndex: this.selectedItemIndex,
      armorEquipped: this.registry.get("armorEquipped") === true,
      shieldRaised: this.player.isShieldRaised,
      saveStatus: this.saveStatus,
    });
    return true;
  }

  private closeInventory() {
    if (!this.inventoryOpen) return;
    this.inventoryOpen = false;
    this.physics.world.resume();
    this.player.clearAttackRequest();
    updateInventoryModal({
      visible: false,
      page: this.inventoryPage,
      inventory: readInventory(this.registry.get("inventory")),
      coins: getCoins(this.registry.get("coins")),
      selectedIndex: this.selectedItemIndex,
      armorEquipped: this.registry.get("armorEquipped") === true,
      shieldRaised: this.player.isShieldRaised,
      saveStatus: this.saveStatus,
    });
  }

  private saveCurrentGame(): string {
    this.saveStatus = saveGame(this.registry, {
      x: this.player.x,
      y: this.player.y,
      hp: this.player.hp,
      kills: this.kills,
    });
    this.registry.set("saveStatus", this.saveStatus);
    return this.saveStatus;
  }

  private addAtmosphere() {
    const { width, height } = this.scale;

    this.fx.addNightOverlay(99990);
    this.playerLight = this.fx.addNightLight(this.player.x, this.player.y, 1.4, 0.45);
    for (const door of this.doorZones) this.fx.addNightLight(door.doorX, door.returnY - 18, 0.9, 0.55);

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
