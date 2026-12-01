import Phaser from "phaser";
import { Player } from "../entities/Player";
import { updateHud, setHudLine, resetTransientHudLines } from "../hud";
import { isChestClaimed, claimChest, treasureFound, BUILDING_COUNT, getMaxHp } from "../gameState";
import { playChestOpen } from "../sound";
import {
  addInventoryItem,
  formatInventory,
  getItemLabel,
  INVENTORY_ITEMS,
  removeInventoryItem,
  readInventory,
  type InventoryItemId,
  type Inventory,
} from "../inventory";

const TILE = 16;

type InteriorVariant = "wood" | "red" | "stone";

// tiny-dungeon.png tile indices (12 cols x 11 rows, 16px, 0 spacing)
const TD = {
  floorSandy: 48,
  floorStained: 51,
  floorDark: 0,
  wall: 36,
  wallDark: 57,
  chest: 89,
};

interface RoomConfig {
  cols: number;
  rows: number;
  floor: number;
  wall: number;
  background: number;
}

// Each building style gets a differently sized, differently dressed room —
// a cozy wood cottage, a mid-size red one, and a larger, moodier stone hall.
const ROOM_CONFIG: Record<InteriorVariant, RoomConfig> = {
  wood: { cols: 7, rows: 6, floor: TD.floorSandy, wall: TD.wall, background: 0x120f1a },
  red: { cols: 9, rows: 7, floor: TD.floorStained, wall: TD.wall, background: 0x0d0b14 },
  stone: { cols: 11, rows: 8, floor: TD.floorDark, wall: TD.wallDark, background: 0x08070c },
};

interface InteriorSceneData {
  variant: InteriorVariant;
  houseId: string;
  returnX: number;
  returnY: number;
  hp?: number;
  kills?: number;
  buildingId: number;
}

function readClaimedChests(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
}

function readStorageMap(value: unknown): Record<string, Inventory> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};

  const storage: Record<string, Inventory> = {};
  for (const [houseId, items] of Object.entries(value)) {
    storage[houseId] = readInventory(items);
  }
  return storage;
}

export class InteriorScene extends Phaser.Scene {
  private player!: Player;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private returnX = 0;
  private returnY = 0;
  private spawnHp?: number;
  private kills = 0;
  private buildingId = 0;
  private variant: InteriorVariant = "wood";
  private transitioning = false;
  private houseId = "";
  private chest!: Phaser.GameObjects.Image;
  private claimKey!: Phaser.Input.Keyboard.Key;
  private inventoryKey!: Phaser.Input.Keyboard.Key;
  private claimPrompt!: Phaser.GameObjects.Text;
  private inventoryPanel!: Phaser.GameObjects.Text;
  private storageText!: Phaser.GameObjects.Text;
  private chestClaimed = false;
  private chestOpen = false;
  private storage: Inventory = readInventory(undefined);
  private lootItems: InventoryItemId[] = [];
  private claimMessage = "";
  private claimMessageUntil = 0;
  private selectedItemIndex = 0;
  private selectItemKeys: Phaser.Input.Keyboard.Key[] = [];
  private storeKey!: Phaser.Input.Keyboard.Key;
  private takeKey!: Phaser.Input.Keyboard.Key;
  private bedX = 0;
  private bedY = 0;

  constructor() {
    super("InteriorScene");
  }

  init(data: InteriorSceneData) {
    this.returnX = data.returnX;
    this.returnY = data.returnY;
    this.spawnHp = data.hp;
    this.kills = data.kills ?? 0;
    this.buildingId = data.buildingId;
    this.variant = data.variant;
    this.transitioning = false;
    this.houseId = data.houseId;
    this.claimMessageUntil = 0;

    const rng = new Phaser.Math.RandomDataGenerator([this.houseId]);
    const weapons: InventoryItemId[] = ["sword", "bow", "axe"];
    const armor: InventoryItemId[] = ["armor", "shield"];
    this.lootItems = [
      "food",
      weapons[rng.between(0, weapons.length - 1)],
      armor[rng.between(0, armor.length - 1)],
    ];
    this.chestClaimed =
      isChestClaimed(this.buildingId) ||
      readClaimedChests(this.registry.get("claimedChests")).includes(this.houseId);
    this.chestOpen = this.chestClaimed;
    this.storage = readStorageMap(this.registry.get("houseStorage"))[this.houseId] ?? readInventory(undefined);
    this.selectedItemIndex = 0;
  }

  create() {
    resetTransientHudLines();
    this.solids = this.physics.add.staticGroup();

    const config = ROOM_CONFIG[this.variant];
    const roomCols = config.cols;
    const roomRows = config.rows;

    const map = this.make.tilemap({
      tileWidth: TILE,
      tileHeight: TILE,
      width: roomCols,
      height: roomRows,
    });
    const tileset = map.addTilesetImage("tiny-dungeon", "tiny-dungeon", TILE, TILE, 0, 0)!;
    const layer = map.createBlankLayer("room", tileset, 0, 0)!;

    const doorCol = Math.floor(roomCols / 2);

    for (let y = 0; y < roomRows; y++) {
      for (let x = 0; x < roomCols; x++) {
        const isBorder = x === 0 || y === 0 || x === roomCols - 1 || y === roomRows - 1;
        const isExit = y === roomRows - 1 && x === doorCol;
        if (isExit) {
          layer.putTileAt(config.floor, x, y);
        } else if (isBorder) {
          layer.putTileAt(config.wall, x, y);
          this.addSolid(x * TILE + TILE / 2, y * TILE + TILE / 2, TILE, TILE);
        } else {
          layer.putTileAt(config.floor, x, y);
        }
      }
    }

    this.chest = this.add.image((roomCols / 2) * TILE, 1.6 * TILE, "tiny-dungeon", TD.chest);
    this.chest.setDepth(this.chest.y);
    if (this.chestClaimed) this.chest.setTint(0x9b8b65).setAlpha(0.7);

    this.bedX = 2.4 * TILE;
    this.bedY = 2.7 * TILE;
    const bed = this.add.graphics();
    bed.fillStyle(0x654329);
    bed.fillRect(this.bedX - 13, this.bedY - 9, 26, 18);
    bed.fillStyle(0x779bc2);
    bed.fillRect(this.bedX - 10, this.bedY - 7, 20, 13);
    bed.fillStyle(0xe9e5d6);
    bed.fillRect(this.bedX - 8, this.bedY - 6, 6, 5);
    bed.setDepth(this.bedY + 1);
    this.addSolid(this.bedX, this.bedY, 24, 16);

    const worldWidth = roomCols * TILE;
    const worldHeight = roomRows * TILE;
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

    this.player = new Player(this, doorCol * TILE + TILE / 2, (roomRows - 2) * TILE, {
      speed: 70,
      maxHp: getMaxHp(),
      hp: this.spawnHp,
    });
    this.physics.add.collider(this.player.sprite, this.solids);
    this.claimKey = this.input.keyboard!.addKey("E");
    setHudLine("treasure", `Treasure: ${treasureFound()}/${BUILDING_COUNT}`, {
      x: 6,
      y: 30,
      fontSize: 10,
      color: "#fff2b3",
    });
    this.inventoryKey = this.input.keyboard!.addKey("I");
    this.selectItemKeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((key) =>
      this.input.keyboard!.addKey(key),
    );
    this.storeKey = this.input.keyboard!.addKey("F");
    this.takeKey = this.input.keyboard!.addKey("G");
    this.inventoryPanel = this.add
      .text(794, 6, formatInventory(readInventory(this.registry.get("inventory"))), {
        fontFamily: "monospace",
        fontSize: "9px",
        color: "#fff2b3",
        backgroundColor: "#1d2924",
        padding: { x: 8, y: 6 },
        lineSpacing: 4,
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(200000)
      .setVisible(false);
    this.storageText = this.add
      .text(400, 532, "", {
        fontFamily: "monospace",
        fontSize: "10px",
        color: "#fff2b3",
        backgroundColor: "#1d2924",
        padding: { x: 8, y: 5 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(200000)
      .setVisible(false);
    this.claimPrompt = this.add
      .text(400, 560, "", {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#fffbe3",
        backgroundColor: "#263b32",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(200000)
      .setVisible(false);

    const exitZone = this.add.zone(doorCol * TILE + TILE / 2, worldHeight - 4, TILE - 4, 8);
    this.physics.add.existing(exitZone, true);
    this.physics.add.overlap(this.player.sprite, exitZone, () => this.exitBuilding());

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldWidth, worldHeight);
    cam.startFollow(this.player.sprite, true);
    cam.setZoom(3);
    cam.setBackgroundColor(config.background);
    cam.fadeIn(250);

    setHudLine("hint", "Walk to the bottom door to leave", { x: 6, y: 42, fontSize: 8, color: "#cccccc" });
  }

  update(_time: number, delta: number) {
    this.player.update(delta);
    updateHud({ hp: this.player.hp, maxHp: this.player.maxHp, kills: this.kills });

    if (Phaser.Input.Keyboard.JustDown(this.inventoryKey)) {
      this.inventoryPanel.setVisible(!this.inventoryPanel.visible);
    }
    if (this.inventoryPanel.visible) {
      this.inventoryPanel.setText(formatInventory(readInventory(this.registry.get("inventory"))));
    }

    for (let index = 0; index < this.selectItemKeys.length; index++) {
      if (Phaser.Input.Keyboard.JustDown(this.selectItemKeys[index])) {
        this.selectedItemIndex = index;
      }
    }

    const nearChest =
      Phaser.Math.Distance.Between(this.player.x, this.player.y, this.chest.x, this.chest.y) < TILE * 2;
    if (nearChest) {
      this.claimPrompt.setVisible(true);
      this.storageText.setVisible(this.chestOpen);

      if (!this.chestOpen && Phaser.Input.Keyboard.JustDown(this.claimKey)) {
        this.openChest();
      }

      if (this.chestOpen) {
        const selected = INVENTORY_ITEMS[this.selectedItemIndex];
        const showingMessage = this.time.now < this.claimMessageUntil;
        this.claimPrompt.setText(
          showingMessage
            ? this.claimMessage
            : `Selected: ${selected.label} · F store · G take`,
        );
        const contents = INVENTORY_ITEMS
          .filter((item) => this.storage[item.id] > 0)
          .map((item) => `${item.label} ${this.storage[item.id]}`);
        this.storageText.setText(`In chest: ${contents.join(", ") || "empty"}`);

        if (Phaser.Input.Keyboard.JustDown(this.storeKey)) this.transferSelectedItem(true);
        if (Phaser.Input.Keyboard.JustDown(this.takeKey)) this.transferSelectedItem(false);
      } else {
        this.claimPrompt.setText(this.chestClaimed ? "Chest already opened" : "E  Open chest");
      }
      return;
    }

    this.storageText.setVisible(false);
    const nearBed =
      Phaser.Math.Distance.Between(this.player.x, this.player.y, this.bedX, this.bedY) < TILE * 2;
    if (nearBed) {
      const showingMessage = this.time.now < this.claimMessageUntil;
      this.claimPrompt
        .setText(showingMessage ? this.claimMessage : "E  Sleep in bed")
        .setVisible(true);
      if (!showingMessage && Phaser.Input.Keyboard.JustDown(this.claimKey)) {
        this.player.rest();
        this.claimMessage = "You slept well. Health restored!";
        this.claimMessageUntil = this.time.now + 2500;
      }
      return;
    }

    this.claimPrompt.setVisible(false);
  }

  private openChest() {
    this.chestOpen = true;
    this.chest.setTint(0x9b8b65).setAlpha(0.7);

    if (!this.chestClaimed) {
      this.chestClaimed = true;
      claimChest(this.buildingId);
      this.player.heal(this.player.maxHp);
      playChestOpen();
      let inventory = readInventory(this.registry.get("inventory"));
      for (const item of this.lootItems) inventory = addInventoryItem(inventory, item);
      this.registry.set("inventory", inventory);

      const claimedChests = readClaimedChests(this.registry.get("claimedChests"));
      claimedChests.push(this.houseId);
      this.registry.set("claimedChests", claimedChests);
      this.claimMessage = `Found ${this.lootItems.map(getItemLabel).join(", ")}!`;
      setHudLine("treasure", `Treasure: ${treasureFound()}/${BUILDING_COUNT}`, {
        x: 6,
        y: 30,
        fontSize: 10,
        color: "#fff2b3",
      });
    } else {
      this.claimMessage = "Chest opened.";
    }
    this.claimMessageUntil = this.time.now + 3000;
  }

  private transferSelectedItem(toChest: boolean) {
    const item = INVENTORY_ITEMS[this.selectedItemIndex];
    const inventory = readInventory(this.registry.get("inventory"));
    if (toChest && inventory[item.id] === 0) {
      this.claimMessage = `No ${item.label} to store.`;
    } else if (!toChest && this.storage[item.id] === 0) {
      this.claimMessage = `No ${item.label} in chest.`;
    } else if (toChest) {
      this.registry.set("inventory", removeInventoryItem(inventory, item.id));
      this.storage = addInventoryItem(this.storage, item.id);
      this.claimMessage = `Stored one ${item.label}.`;
    } else {
      this.registry.set("inventory", addInventoryItem(inventory, item.id));
      this.storage = removeInventoryItem(this.storage, item.id);
      this.claimMessage = `Took one ${item.label}.`;
    }

    const storageMap = readStorageMap(this.registry.get("houseStorage"));
    storageMap[this.houseId] = this.storage;
    this.registry.set("houseStorage", storageMap);
    this.claimMessageUntil = this.time.now + 1800;
  }

  private addSolid(x: number, y: number, width: number, height: number) {
    const rect = this.add.rectangle(x, y, width, height);
    rect.setVisible(false);
    this.physics.add.existing(rect, true);
    this.solids.add(rect);
  }

  private exitBuilding() {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      this.scene.start("MainScene", {
        spawnX: this.returnX,
        spawnY: this.returnY,
        hp: this.player.hp,
        kills: this.kills,
      });
    });
  }
}
