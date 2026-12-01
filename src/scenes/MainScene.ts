import Phaser from "phaser";
import { Player } from "../entities/Player";
import { Enemy, type EnemyKind } from "../entities/Enemy";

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
};

type BuildingBlueprint = number[][];
type BuildingVariant = "wood" | "red" | "stone";

const BUILDING_WOOD: BuildingBlueprint = [
  [TT.roofBlueL, TT.roofBlueWindow, TT.roofBlueR],
  [TT.roofBluePeakL, TT.roofBluePeak, TT.roofBluePeakR],
  [TT.wallWoodL, TT.doorWood, TT.wallWoodR],
];

const BUILDING_RED: BuildingBlueprint = [
  [TT.roofRedL, TT.roofRedWindow, TT.roofRedR],
  [TT.roofRedPeakL, TT.roofRedPeak, TT.roofRedPeakR],
  [TT.wallRed, TT.doorSimple, TT.wallRed],
];

const BUILDING_STONE: BuildingBlueprint = [
  [TT.roofBlueL, TT.roofBlueWindow, TT.roofBlueR],
  [TT.roofBluePeakL, TT.roofBluePeak, TT.roofBluePeakR],
  [TT.wallStoneL, TT.doorStone, TT.wallStoneR],
];

interface MainSceneData {
  spawnX?: number;
  spawnY?: number;
}

export class MainScene extends Phaser.Scene {
  private player!: Player;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private enemies: Enemy[] = [];
  private hpText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private transitioning = false;
  private spawnX?: number;
  private spawnY?: number;
  private doorZones: Array<{
    zone: Phaser.GameObjects.Zone;
    variant: BuildingVariant;
    doorX: number;
    returnY: number;
  }> = [];

  constructor() {
    super("MainScene");
  }

  init(data: MainSceneData) {
    this.spawnX = data?.spawnX;
    this.spawnY = data?.spawnY;
    this.transitioning = false;
    this.enemies = [];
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
    this.solids = this.physics.add.staticGroup();

    this.buildGround();
    this.buildTrees();

    const buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint; variant: BuildingVariant }> = [
      { x: 14, y: 10, type: BUILDING_WOOD, variant: "wood" },
      { x: 30, y: 8, type: BUILDING_RED, variant: "red" },
      { x: 50, y: 14, type: BUILDING_STONE, variant: "stone" },
      { x: 20, y: 32, type: BUILDING_RED, variant: "red" },
      { x: 44, y: 36, type: BUILDING_WOOD, variant: "wood" },
      { x: 62, y: 28, type: BUILDING_STONE, variant: "stone" },
    ];
    for (const spot of buildingSpots) {
      this.buildBuilding(spot.x, spot.y, spot.type, spot.variant);
    }

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const spawnX = this.spawnX ?? TILE * 10;
    const spawnY = this.spawnY ?? TILE * 20;
    this.player = new Player(this, spawnX, spawnY, { speed: PLAYER_SPEED, maxHp: 5 });
    this.physics.add.collider(this.player.sprite, this.solids);
    this.wireDoorOverlaps();

    this.spawnNpc(TILE * 16, TILE * 13, TD.wizard);
    this.spawnNpc(TILE * 32, TILE * 11, TD.elder);
    this.spawnNpc(TILE * 22, TILE * 35, TD.girl);
    this.spawnNpc(TILE * 46, TILE * 39, TD.villagerA);

    this.spawnEnemies();

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    cam.startFollow(this.player.sprite, true);
    cam.setZoom(3);
    cam.fadeIn(250);

    this.addAtmosphere();
    this.buildHud();
  }

  update(_time: number, delta: number) {
    const { attacking } = this.player.update(delta);

    for (const enemy of this.enemies) {
      enemy.update(delta, this.player.x, this.player.y);
      if (!enemy.dead && !this.player.isInvulnerable) {
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.sprite.x, enemy.sprite.y);
        if (dist < 9) {
          this.player.takeDamage(1, enemy.sprite.x, enemy.sprite.y);
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead || e.sprite.active);

    if (attacking && !this.player.isDead) {
      this.performSwordSwing();
    }

    this.hpText.setText(`HP: ${this.player.hp}/${this.player.maxHp}`);

    if (this.player.isDead && this.hintText.text !== "You died...") {
      this.hintText.setText("You died...").setColor("#ff6666");
    }
  }

  private performSwordSwing() {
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
      }
    }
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

  private buildTrees() {
    const rng = new Phaser.Math.RandomDataGenerator(["tree-seed"]);
    const types = [TT.treeGreen, TT.treeGreen, TT.treeAutumn, TT.bush];
    for (let i = 0; i < 90; i++) {
      const x = rng.between(1, WORLD_COLS - 2) * TILE + TILE / 2;
      const y = rng.between(1, WORLD_ROWS - 2) * TILE + TILE / 2;
      const frame = Phaser.Utils.Array.GetRandom(types);
      const tree = this.add.image(x, y, "tiny-town", frame);
      tree.setOrigin(0.5, 0.85);
      tree.setDepth(y);
      this.addSolid(x, y + 4, 10, 6);
    }
  }

  private buildBuilding(tileX: number, tileY: number, blueprint: BuildingBlueprint, variant: BuildingVariant) {
    const map = this.make.tilemap({
      tileWidth: TILE,
      tileHeight: TILE,
      width: blueprint[0].length,
      height: blueprint.length,
    });
    const tileset = map.addTilesetImage("tiny-town", "tiny-town", TILE, TILE, 0, 0)!;
    const layer = map.createBlankLayer("building", tileset, tileX * TILE, tileY * TILE)!;

    for (let row = 0; row < blueprint.length; row++) {
      for (let col = 0; col < blueprint[row].length; col++) {
        layer.putTileAt(blueprint[row][col], col, row);
      }
    }
    layer.setDepth(tileY * TILE);

    const width = blueprint[0].length * TILE;
    const wallRowY = tileY * TILE + (blueprint.length - 0.5) * TILE;
    this.addSolid(tileX * TILE + width / 2, wallRowY, width - 4, TILE - 2);

    // Door trigger sits just outside the doorway (door is the center column,
    // bottom row of the blueprint).
    const doorCol = Math.floor(blueprint[0].length / 2);
    const doorWorldX = tileX * TILE + doorCol * TILE + TILE / 2;
    const doorWorldY = tileY * TILE + blueprint.length * TILE;
    const returnY = doorWorldY + TILE * 0.75;

    const zone = this.add.zone(doorWorldX, doorWorldY + 2, TILE - 4, 8);
    this.physics.add.existing(zone, true);
    this.doorZones.push({ zone, variant, doorX: doorWorldX, returnY });
  }

  // Buildings (and their door zones) are constructed before the player
  // exists, so overlaps are wired up afterwards in a single pass.
  private wireDoorOverlaps() {
    for (const door of this.doorZones) {
      this.physics.add.overlap(this.player.sprite, door.zone, () => {
        this.enterBuilding(door.variant, door.doorX, door.returnY);
      });
    }
  }

  private spawnNpc(x: number, y: number, frame: number) {
    const npc = this.add.image(x, y, "tiny-dungeon", frame);
    npc.setDepth(y);
    this.addSolid(x, y + 4, 8, 6);
  }

  private addSolid(x: number, y: number, width: number, height: number) {
    const rect = this.add.rectangle(x, y, width, height);
    rect.setVisible(false);
    this.physics.add.existing(rect, true);
    this.solids.add(rect);
  }

  private enterBuilding(variant: BuildingVariant, returnX: number, returnY: number) {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      this.scene.start("InteriorScene", { variant, returnX, returnY });
    });
  }

  private buildHud() {
    this.hpText = this.add
      .text(6, 6, "HP: 5/5", { fontFamily: "monospace", fontSize: "10px", color: "#ffffff" })
      .setScrollFactor(0)
      .setDepth(200000);
    this.hintText = this.add
      .text(6, 18, "WASD/Arrows move · SPACE attack", {
        fontFamily: "monospace",
        fontSize: "8px",
        color: "#cccccc",
      })
      .setScrollFactor(0)
      .setDepth(200000);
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
