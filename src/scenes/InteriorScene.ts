import Phaser from "phaser";
import { Player } from "../entities/Player";
import { updateHud } from "../hud";

const TILE = 16;
const ROOM_COLS = 9;
const ROOM_ROWS = 7;

// tiny-dungeon.png tile indices (12 cols x 11 rows, 16px, 0 spacing)
const TD = {
  floor: 49,
  wall: 36,
  chest: 89,
};

interface InteriorSceneData {
  variant: "wood" | "red" | "stone";
  returnX: number;
  returnY: number;
  hp?: number;
  kills?: number;
}

export class InteriorScene extends Phaser.Scene {
  private player!: Player;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private returnX = 0;
  private returnY = 0;
  private spawnHp?: number;
  private kills = 0;
  private transitioning = false;
  private chest!: Phaser.GameObjects.Image;
  private claimKey!: Phaser.Input.Keyboard.Key;
  private claimPrompt!: Phaser.GameObjects.Text;
  private treasureCount!: Phaser.GameObjects.Text;
  private chestClaimed = false;

  constructor() {
    super("InteriorScene");
  }

  init(data: InteriorSceneData) {
    this.returnX = data.returnX;
    this.returnY = data.returnY;
    this.spawnHp = data.hp;
    this.kills = data.kills ?? 0;
    this.transitioning = false;
    this.chestClaimed = false;
  }

  create() {
    this.solids = this.physics.add.staticGroup();

    const map = this.make.tilemap({
      tileWidth: TILE,
      tileHeight: TILE,
      width: ROOM_COLS,
      height: ROOM_ROWS,
    });
    const tileset = map.addTilesetImage("tiny-dungeon", "tiny-dungeon", TILE, TILE, 0, 0)!;
    const layer = map.createBlankLayer("room", tileset, 0, 0)!;

    const doorCol = Math.floor(ROOM_COLS / 2);

    for (let y = 0; y < ROOM_ROWS; y++) {
      for (let x = 0; x < ROOM_COLS; x++) {
        const isBorder = x === 0 || y === 0 || x === ROOM_COLS - 1 || y === ROOM_ROWS - 1;
        const isExit = y === ROOM_ROWS - 1 && x === doorCol;
        if (isExit) {
          layer.putTileAt(TD.floor, x, y);
        } else if (isBorder) {
          layer.putTileAt(TD.wall, x, y);
          this.addSolid(x * TILE + TILE / 2, y * TILE + TILE / 2, TILE, TILE);
        } else {
          layer.putTileAt(TD.floor, x, y);
        }
      }
    }

    this.chest = this.add.image((ROOM_COLS / 2) * TILE, 1.6 * TILE, "tiny-dungeon", TD.chest);
    this.chest.setDepth(this.chest.y);

    const worldWidth = ROOM_COLS * TILE;
    const worldHeight = ROOM_ROWS * TILE;
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

    this.player = new Player(this, doorCol * TILE + TILE / 2, (ROOM_ROWS - 2) * TILE, {
      speed: 70,
      maxHp: 5,
      hp: this.spawnHp,
    });
    this.physics.add.collider(this.player.sprite, this.solids);
    this.claimKey = this.input.keyboard!.addKey("E");
    // HP/Kills are rendered via the DOM overlay in hud.ts (see updateHud in
    // update() below) — Phaser's WebGL Text objects don't render reliably in
    // some environments.
    this.treasureCount = this.add
      .text(6, 30, "Treasure: 0/1", {
        fontFamily: "monospace",
        fontSize: "10px",
        color: "#fff2b3",
      })
      .setScrollFactor(0)
      .setDepth(200000);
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
    cam.setBackgroundColor(0x0d0b14);
    cam.fadeIn(250);

    this.add
      .text(6, 42, "Walk to the bottom door to leave", {
        fontFamily: "monospace",
        fontSize: "8px",
        color: "#cccccc",
      })
      .setScrollFactor(0)
      .setDepth(200000);
  }

  update(_time: number, delta: number) {
    this.player.update(delta);
    updateHud({ hp: this.player.hp, maxHp: this.player.maxHp, kills: this.kills });

    const chestDistance = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      this.chest.x,
      this.chest.y,
    );
    const nearChest = chestDistance < TILE * 2;
    this.claimPrompt
      .setText(this.chestClaimed ? "Chest claimed!" : "E  Claim chest")
      .setVisible(nearChest);

    if (nearChest && !this.chestClaimed && Phaser.Input.Keyboard.JustDown(this.claimKey)) {
      this.chestClaimed = true;
      this.chest.setTint(0x9b8b65).setAlpha(0.7);
      this.treasureCount.setText("Treasure: 1/1");
    }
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
