import Phaser from "phaser";
import { Player } from "../entities/Player";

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
}

export class InteriorScene extends Phaser.Scene {
  private player!: Player;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private returnX = 0;
  private returnY = 0;
  private transitioning = false;

  constructor() {
    super("InteriorScene");
  }

  init(data: InteriorSceneData) {
    this.returnX = data.returnX;
    this.returnY = data.returnY;
    this.transitioning = false;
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

    const chest = this.add.image((ROOM_COLS / 2) * TILE, 1.6 * TILE, "tiny-dungeon", TD.chest);
    chest.setDepth(chest.y);

    const worldWidth = ROOM_COLS * TILE;
    const worldHeight = ROOM_ROWS * TILE;
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

    this.player = new Player(this, doorCol * TILE + TILE / 2, (ROOM_ROWS - 2) * TILE, { speed: 70, maxHp: 5 });
    this.physics.add.collider(this.player.sprite, this.solids);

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
      .text(6, 6, "Press the door to leave", {
        fontFamily: "monospace",
        fontSize: "8px",
        color: "#cccccc",
      })
      .setScrollFactor(0)
      .setDepth(200000);
  }

  update(_time: number, delta: number) {
    this.player.update(delta);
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
      this.scene.start("MainScene", { spawnX: this.returnX, spawnY: this.returnY });
    });
  }
}
