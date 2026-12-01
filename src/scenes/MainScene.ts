import Phaser from "phaser";

const TILE = 16;
const WORLD_COLS = 80;
const WORLD_ROWS = 60;
const WORLD_WIDTH = WORLD_COLS * TILE;
const WORLD_HEIGHT = WORLD_ROWS * TILE;
const PLAYER_SPEED = 90;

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
};

type BuildingBlueprint = number[][];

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

export class MainScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<"up" | "down" | "left" | "right", Phaser.Input.Keyboard.Key>;
  private solids!: Phaser.Physics.Arcade.StaticGroup;

  constructor() {
    super("MainScene");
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

    const buildingSpots: Array<{ x: number; y: number; type: BuildingBlueprint }> = [
      { x: 14, y: 10, type: BUILDING_WOOD },
      { x: 30, y: 8, type: BUILDING_RED },
      { x: 50, y: 14, type: BUILDING_STONE },
      { x: 20, y: 32, type: BUILDING_RED },
      { x: 44, y: 36, type: BUILDING_WOOD },
      { x: 62, y: 28, type: BUILDING_STONE },
    ];
    for (const spot of buildingSpots) {
      this.buildBuilding(spot.x, spot.y, spot.type);
    }

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    this.player = this.physics.add.sprite(TILE * 10, TILE * 20, "tiny-dungeon", TD.villagerB);
    this.player.setCollideWorldBounds(true);
    this.player.setSize(10, 10);
    this.player.setOffset(3, 5);
    this.player.setDepth(this.player.y);

    this.spawnNpc(TILE * 16, TILE * 13, TD.wizard);
    this.spawnNpc(TILE * 32, TILE * 11, TD.elder);
    this.spawnNpc(TILE * 22, TILE * 35, TD.girl);
    this.spawnNpc(TILE * 46, TILE * 39, TD.villagerA);

    this.physics.add.collider(this.player, this.solids);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    cam.startFollow(this.player, true);
    cam.setZoom(3);

    this.addAtmosphere();

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      up: this.input.keyboard!.addKey("W"),
      down: this.input.keyboard!.addKey("S"),
      left: this.input.keyboard!.addKey("A"),
      right: this.input.keyboard!.addKey("D"),
    };
  }

  update() {
    const left = this.cursors.left.isDown || this.wasd.left.isDown;
    const right = this.cursors.right.isDown || this.wasd.right.isDown;
    const up = this.cursors.up.isDown || this.wasd.up.isDown;
    const down = this.cursors.down.isDown || this.wasd.down.isDown;

    const velocity = new Phaser.Math.Vector2(0, 0);
    if (left) velocity.x -= 1;
    if (right) velocity.x += 1;
    if (up) velocity.y -= 1;
    if (down) velocity.y += 1;

    velocity.normalize().scale(PLAYER_SPEED);
    this.player.setVelocity(velocity.x, velocity.y);

    if (velocity.x < 0) this.player.setFlipX(true);
    else if (velocity.x > 0) this.player.setFlipX(false);

    this.player.setDepth(this.player.y);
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

  private buildBuilding(tileX: number, tileY: number, blueprint: BuildingBlueprint) {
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

  private addAtmosphere() {
    const { width, height } = this.scale;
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
