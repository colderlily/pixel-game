import Phaser from "phaser";
import { Player } from "../entities/Player";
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
import {
  isChestClaimed,
  claimChest,
  treasureFound,
  BUILDING_COUNT,
  getMaxHp,
  advanceClock,
  canSleepNow,
  formatClock,
  getClock,
  getNightAmount,
  sleepUntilMorning,
} from "../gameState";
import { playChestOpen, playHeal } from "../sound";
import { saveGame } from "../saveGame";
import { changeCoins, getCoins } from "../economy";
import {
  addInventoryItem,
  getItemLabel,
  INVENTORY_ITEMS,
  removeInventoryItem,
  readInventory,
  swapEquippedItem,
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
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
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
  private shieldKey!: Phaser.Input.Keyboard.Key;
  private inventoryLeftKey!: Phaser.Input.Keyboard.Key;
  private inventoryRightKey!: Phaser.Input.Keyboard.Key;
  private inventoryCloseKey!: Phaser.Input.Keyboard.Key;
  private claimPrompt!: Phaser.GameObjects.Text;
  private storageText!: Phaser.GameObjects.Text;
  private chestClaimed = false;
  private chestOpen = false;
  private storage: Inventory = readInventory(undefined);
  private lootItems: InventoryItemId[] = [];
  private chestCoins = 0;
  private claimMessage = "";
  private claimMessageUntil = 0;
  private selectedItemIndex = 1;
  private inventoryOpen = false;
  private inventoryPage: "equipment" | "save" = "equipment";
  private saveStatus = "No saved game yet.";
  private selectItemKeys: Phaser.Input.Keyboard.Key[] = [];
  private storeKey!: Phaser.Input.Keyboard.Key;
  private takeKey!: Phaser.Input.Keyboard.Key;
  private bedX = 0;
  private bedY = 0;
  private sleeping = false;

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
    this.sleeping = false;
    this.houseId = data.houseId;
    this.claimMessageUntil = 0;
    this.inventoryOpen = false;
    this.inventoryPage = "equipment";
    this.saveStatus = this.registry.get("saveStatus") ?? "No saved game yet.";

    const rng = new Phaser.Math.RandomDataGenerator([this.houseId]);
    const weapons: InventoryItemId[] = ["sword", "bow", "axe"];
    const armor: InventoryItemId[] = ["armor", "shield"];
    this.lootItems = [
      "food",
      weapons[rng.between(0, weapons.length - 1)],
      armor[rng.between(0, armor.length - 1)],
    ];
    this.chestCoins = rng.between(6, 14);
    this.chestClaimed =
      isChestClaimed(this.buildingId) ||
      readClaimedChests(this.registry.get("claimedChests")).includes(this.houseId);
    this.chestOpen = this.chestClaimed;
    this.storage = readStorageMap(this.registry.get("houseStorage"))[this.houseId] ?? readInventory(undefined);
    const savedItemIndex = this.registry.get("selectedItemIndex");
    this.selectedItemIndex =
      typeof savedItemIndex === "number" &&
      Number.isInteger(savedItemIndex) &&
      savedItemIndex >= 0 &&
      savedItemIndex < INVENTORY_ITEMS.length
        ? savedItemIndex
        : 1;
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
    this.claimKey = this.input.keyboard!.addKey("E");
    setHudLine("treasure", `Treasure: ${treasureFound()}/${BUILDING_COUNT}`, {
      x: 6,
      y: 30,
      fontSize: 10,
      color: "#fff2b3",
    });
    this.inventoryKey = this.input.keyboard!.addKey("P");
    this.shieldKey = this.input.keyboard!.addKey("C");
    this.inventoryLeftKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
    this.inventoryRightKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
    this.inventoryCloseKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.selectItemKeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-"].map((key) =>
      this.input.keyboard!.addKey(key),
    );
    this.storeKey = this.input.keyboard!.addKey("F");
    this.takeKey = this.input.keyboard!.addKey("G");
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

    this.uiCamera = this.cameras.add();
    this.uiCamera.setScroll(0, 0);
    this.uiCamera.ignore(
      this.children.list.filter(
        (child) =>
          child !== this.storageText &&
          child !== this.claimPrompt,
      ),
    );
    this.cameras.main.ignore([this.storageText, this.claimPrompt]);

    setHudLine("hint", "Walk to the bottom door to leave · C shield · P inventory", {
      x: 6,
      y: 42,
      fontSize: 8,
      color: "#cccccc",
    });
    updateInventoryModal({
      visible: false,
      page: this.inventoryPage,
      inventory: readInventory(this.registry.get("inventory")),
      coins: getCoins(this.registry.get("coins")),
      selectedIndex: this.selectedItemIndex,
      armorEquipped,
      shieldRaised: this.player.isShieldRaised,
      saveStatus: this.saveStatus,
    });
    setInventoryModalHandlers(
      () => this.saveCurrentGame(),
      () => this.closeInventory(),
    );
  }

  update(_time: number, delta: number) {
    if (this.updateInventoryScreen()) return;
    if (this.sleeping) return;

    advanceClock(delta);
    const { attacking } = this.player.update(delta);
    if (attacking && INVENTORY_ITEMS[this.selectedItemIndex].id === "food") this.eatFood();
    updateHud({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      kills: this.kills,
      coins: getCoins(this.registry.get("coins")),
      clock: formatClock(),
      night: getNightAmount() >= 0.5,
    });
    updateInventoryBar(this.selectedItemIndex);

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
          .map((item) => `${item.label} x${this.storage[item.id]}`);
        this.storageText.setText(`Chest: ${contents.join(", ") || "empty"}`);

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
        if (canSleepNow()) {
          this.sleepInBed();
        } else {
          this.claimMessage = "It's still daytime. Come back to sleep after dark.";
          this.claimMessageUntil = this.time.now + 2500;
        }
      }
      return;
    }

    this.claimPrompt.setVisible(false);
  }

  /** Fade to black, skip the night, and wake up rested in the morning. */
  private sleepInBed() {
    this.sleeping = true;
    this.player.sprite.setVelocity(0, 0);
    this.claimPrompt.setText("Zzz...").setVisible(true);
    const cam = this.cameras.main;
    cam.fadeOut(800, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      sleepUntilMorning();
      this.player.rest();
      this.time.delayedCall(700, () => {
        cam.fadeIn(800);
        this.sleeping = false;
        this.claimMessage = `Good morning! It's day ${getClock().day}. You feel rested.`;
        this.claimMessageUntil = this.time.now + 3000;
      });
    });
  }

  private eatFood() {
    const inventory = readInventory(this.registry.get("inventory"));
    if (inventory.food <= 0 || this.player.hp >= this.player.maxHp) {
      this.claimMessage = inventory.food <= 0 ? "You have no food." : "You're already at full health.";
      this.claimMessageUntil = this.time.now + 2000;
      return;
    }
    this.registry.set("inventory", removeInventoryItem(inventory, "food"));
    this.player.heal(1);
    playHeal();
    this.claimMessage = "Yum! You got back 1 heart.";
    this.claimMessageUntil = this.time.now + 2000;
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
    let updatedInventory = swapEquippedItem(inventory, currentItem, nextItem);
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
      x: this.returnX,
      y: this.returnY,
      hp: this.player.hp,
      kills: this.kills,
    });
    this.registry.set("saveStatus", this.saveStatus);
    return this.saveStatus;
  }

  private openChest() {
    this.chestOpen = true;
    this.chest.setTint(0x9b8b65).setAlpha(0.7);

    if (!this.chestClaimed) {
      this.chestClaimed = true;
      claimChest(this.buildingId);
      this.player.heal(this.player.maxHp);
      playChestOpen();
      for (const item of this.lootItems) this.storage = addInventoryItem(this.storage, item);
      this.registry.set("coins", changeCoins(this.registry.get("coins"), this.chestCoins));

      const claimedChests = readClaimedChests(this.registry.get("claimedChests"));
      claimedChests.push(this.houseId);
      this.registry.set("claimedChests", claimedChests);
      const storageMap = readStorageMap(this.registry.get("houseStorage"));
      storageMap[this.houseId] = this.storage;
      this.registry.set("houseStorage", storageMap);
      this.claimMessage = `Chest contains ${this.lootItems.map(getItemLabel).join(", ")} and ${this.chestCoins} coins!`;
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
