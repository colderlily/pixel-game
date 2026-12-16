import Phaser from "phaser";

// Visual polish shared by the world scenes: soft shadows, water shimmer,
// fire glow, ambient particles, and grass decorations. Everything here is
// purely cosmetic and never touches physics or game state.

const SHADOW_DEPTH = 1.5;

type Positioned = Phaser.GameObjects.GameObject & { x: number; y: number; visible: boolean };

interface FollowShadow {
  shadow: Phaser.GameObjects.Image;
  target: Positioned;
  offsetY: number;
}

export function ensureFxTextures(scene: Phaser.Scene) {
  const tex = scene.textures;

  if (!tex.exists("fx-shadow")) {
    const canvas = tex.createCanvas("fx-shadow", 32, 16)!;
    const ctx = canvas.getContext();
    const gradient = ctx.createRadialGradient(16, 8, 1, 16, 8, 16);
    gradient.addColorStop(0, "rgba(24,30,20,0.6)");
    gradient.addColorStop(0.7, "rgba(24,30,20,0.5)");
    gradient.addColorStop(1, "rgba(20,16,30,0)");
    ctx.save();
    ctx.scale(1, 0.5);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(16, 16, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    canvas.refresh();
  }

  if (!tex.exists("fx-glow")) {
    const canvas = tex.createCanvas("fx-glow", 64, 64)!;
    const ctx = canvas.getContext();
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,210,120,0.9)");
    gradient.addColorStop(0.35, "rgba(255,150,60,0.35)");
    gradient.addColorStop(1, "rgba(255,120,40,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    canvas.refresh();
  }

  if (!tex.exists("fx-dot")) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 2, 2);
    g.generateTexture("fx-dot", 2, 2);
    g.destroy();
  }

  if (!tex.exists("fx-sparkle")) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xffffff, 1).fillRect(1, 0, 1, 3).fillRect(0, 1, 3, 1);
    g.generateTexture("fx-sparkle", 3, 3);
    g.destroy();
  }

  if (!tex.exists("fx-decor")) {
    // Four 5x5 frames: grass tuft, yellow flower, white flower, red flower.
    const g = scene.make.graphics({}, false);
    g.fillStyle(0x4f8a35, 1).fillRect(0, 2, 1, 3).fillRect(2, 0, 1, 5).fillRect(4, 1, 1, 4);
    g.fillStyle(0x7fbf4a, 1).fillRect(1, 3, 1, 2).fillRect(3, 2, 1, 3);
    const flower = (ox: number, petal: number) => {
      g.fillStyle(0x4f8a35, 1).fillRect(ox + 2, 3, 1, 2);
      g.fillStyle(petal, 1).fillRect(ox + 1, 1, 3, 1).fillRect(ox + 2, 0, 1, 3);
      g.fillStyle(0xffe58a, 1).fillRect(ox + 2, 1, 1, 1);
    };
    flower(5, 0xf2c94c);
    flower(10, 0xf4f1e6);
    flower(15, 0xd9534f);
    g.generateTexture("fx-decor", 20, 5);
    g.destroy();
    const texture = tex.get("fx-decor");
    for (let i = 0; i < 4; i++) texture.add(i, 0, i * 5, 0, 5, 5);
  }
}

export class WorldFx {
  private followers: FollowShadow[] = [];
  private nightOverlay?: Phaser.GameObjects.Rectangle;
  private nightLights: Array<{ image: Phaser.GameObjects.Image; strength: number; flicker: boolean }> = [];
  private ambient?: Phaser.GameObjects.Particles.ParticleEmitter;

  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    ensureFxTextures(scene);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.update, this);
      this.followers = [];
      this.nightLights = [];
      this.nightOverlay = undefined;
    });
  }

  /** Soft ellipse under a sprite that tracks it until it is destroyed. */
  addShadow(target: Positioned, width: number, offsetY: number) {
    const shadow = this.scene.add
      .image(target.x, target.y + offsetY, "fx-shadow")
      .setDisplaySize(width, width * 0.5)
      .setDepth(SHADOW_DEPTH);
    this.followers.push({ shadow, target, offsetY });
    return shadow;
  }

  /** A shadow that never moves (rocks, furniture). */
  addStaticShadow(x: number, y: number, width: number) {
    return this.scene.add
      .image(x, y, "fx-shadow")
      .setDisplaySize(width, width * 0.45)
      .setDepth(SHADOW_DEPTH);
  }

  /** Shimmering glints over a rectangle of water, skipping non-water spots. */
  addWaterGlints(
    area: { x: number; y: number; width: number; height: number },
    count: number,
    isWater: (x: number, y: number) => boolean,
    depth: number,
  ) {
    const rng = new Phaser.Math.RandomDataGenerator(["water-glints"]);
    const layers = [0, 1, 2].map(() => this.scene.add.graphics().setDepth(depth));
    for (let i = 0; i < count; i++) {
      const x = area.x + rng.frac() * area.width;
      const y = area.y + rng.frac() * area.height;
      if (!isWater(x, y)) continue;
      const layer = layers[i % layers.length];
      const length = rng.between(3, 7);
      layer.fillStyle(0x9fd8e0, 0.7).fillRect(Math.round(x), Math.round(y), length, 1);
      layer.fillStyle(0xe8fbff, 0.8).fillRect(Math.round(x) + 1, Math.round(y), 1, 1);
    }
    layers.forEach((layer, index) => {
      layer.setAlpha(0);
      this.scene.tweens.add({
        targets: layer,
        alpha: 1,
        duration: 1400,
        delay: index * 900,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  /** Pulsing white surf ring around an elliptical shoreline. */
  addShoreFoam(x: number, y: number, width: number, height: number, depth: number) {
    const foam = this.scene.add.graphics().setDepth(depth);
    foam.lineStyle(3, 0xd9f1ee, 0.55).strokeEllipse(x, y, width, height);
    foam.lineStyle(1, 0xffffff, 0.5).strokeEllipse(x, y, width + 7, height + 6);
    this.scene.tweens.add({
      targets: foam,
      alpha: { from: 0.35, to: 0.9 },
      scaleX: { from: 1, to: 1 + 6 / width },
      scaleY: { from: 1, to: 1 + 6 / height },
      x: { from: 0, to: -x * (6 / width) },
      y: { from: 0, to: -y * (6 / height) },
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  /** Occasional twinkles over an elliptical pond. */
  addPondSparkles(x: number, y: number, width: number, height: number, depth: number) {
    const emitter = this.scene.add.particles(0, 0, "fx-sparkle", {
      emitZone: {
        type: "random",
        source: new Phaser.Geom.Ellipse(x, y, width * 0.75, height * 0.65),
      } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      lifespan: 900,
      frequency: 260,
      // Sine ease makes each sparkle fade in and back out.
      alpha: { start: 0, end: 0.9, ease: (t: number) => Math.sin(t * Math.PI) },
      scale: { start: 0.6, end: 1 },
      tint: 0xeafcff,
    });
    emitter.setDepth(depth);
    return emitter;
  }

  /** Warm flickering light and rising embers for a campfire. */
  addFire(x: number, y: number, depth: number) {
    const glow = this.scene.add
      .image(x, y, "fx-glow")
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(depth + 1)
      .setScale(1.1)
      .setAlpha(0.55);
    this.scene.tweens.add({
      targets: glow,
      scale: { from: 1.0, to: 1.25 },
      alpha: { from: 0.45, to: 0.7 },
      duration: 180,
      yoyo: true,
      repeat: -1,
      repeatDelay: 40,
      ease: "Stepped",
      easeParams: [3],
    });

    const embers = this.scene.add.particles(x, y - 6, "fx-dot", {
      x: { min: -4, max: 4 },
      speedY: { min: -28, max: -14 },
      speedX: { min: -6, max: 6 },
      lifespan: { min: 500, max: 1000 },
      frequency: 120,
      scale: { start: 1, end: 0.3 },
      alpha: { start: 1, end: 0 },
      tint: [0xffdf75, 0xf08b37, 0xff6a3d],
      blendMode: Phaser.BlendModes.ADD,
    });
    embers.setDepth(depth + 2);
    this.addNightLight(x, y, 2.2, 0.95, true);
  }

  /** Drifting pollen over whatever the main camera is looking at. */
  addAmbientParticles(camera: Phaser.Cameras.Scene2D.Camera) {
    const view = camera.worldView;
    const zone = new Phaser.Geom.Rectangle(0, 0, 0, 0);
    this.ambient = this.scene.add.particles(0, 0, "fx-dot", {
      emitZone: { type: "random", source: zone } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      lifespan: { min: 3000, max: 6000 },
      frequency: 140,
      speedX: { min: -6, max: 10 },
      speedY: { min: -8, max: 4 },
      scale: { min: 0.4, max: 0.9 },
      alpha: { start: 0, end: 0.75, ease: (t: number) => Math.sin(t * Math.PI) },
      tint: [0xfff6c8, 0xe9f7b0, 0xffffff],
    });
    this.ambient.setDepth(90000);
    const track = () => zone.setTo(view.x - 20, view.y - 20, view.width + 40, view.height + 40);
    this.scene.events.on(Phaser.Scenes.Events.POST_UPDATE, track);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, track);
    });
  }

  /** Scatter flowers and grass tufts on open ground using one cheap Blitter. */
  addGrassDecor(
    cols: number,
    rows: number,
    tile: number,
    isOpen: (tileX: number, tileY: number) => boolean,
    depth: number,
  ) {
    const blitter = this.scene.add.blitter(0, 0, "fx-decor").setDepth(depth);
    const rng = new Phaser.Math.RandomDataGenerator(["grass-decor"]);
    for (let tileY = 0; tileY < rows; tileY++) {
      for (let tileX = 0; tileX < cols; tileX++) {
        const roll = rng.frac();
        if (roll > 0.16) continue;
        if (!isOpen(tileX, tileY)) continue;
        const frame = roll < 0.11 ? 0 : rng.between(1, 3);
        blitter.create(tileX * tile + rng.between(1, tile - 6), tileY * tile + rng.between(1, tile - 6), frame);
      }
    }
    return blitter;
  }

  /**
   * Screen-wide night tint. Must be created before the HUD camera is set up,
   * since it is a screen-space object the HUD camera would otherwise draw.
   */
  addNightOverlay(depth: number) {
    const { width, height } = this.scene.scale;
    this.nightOverlay = this.scene.add
      .rectangle(0, 0, width, height, 0x34407a)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(depth)
      .setAlpha(0);
  }

  /** A warm glow that only shows at night (bonfires, windows, a lantern). */
  addNightLight(x: number, y: number, scale: number, strength = 0.8, flicker = false) {
    const image = this.scene.add
      .image(x, y, "fx-glow")
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(scale)
      .setDepth(99995)
      .setAlpha(0);
    this.nightLights.push({ image, strength, flicker });
    return image;
  }

  /** 0 = daylight, 1 = full night. */
  setNightAmount(amount: number) {
    if (this.nightOverlay) this.nightOverlay.setAlpha(amount * 0.9);
    const t = this.scene.time.now;
    for (const light of this.nightLights) {
      const wobble = light.flicker ? 0.85 + Math.sin(t / 70) * 0.08 + Math.sin(t / 31) * 0.07 : 1;
      light.image.setAlpha(amount * light.strength * wobble);
    }
  }

  /** Gentle saturation/contrast boost; WebGL only, ignored on canvas. */
  applyColorGrade(camera: Phaser.Cameras.Scene2D.Camera) {
    if (this.scene.game.renderer.type !== Phaser.WEBGL || !camera.postFX) return;
    const grade = camera.postFX.addColorMatrix();
    grade.saturate(0.18);
    grade.contrast(0.06, true);
  }

  private update() {
    if (this.followers.length === 0) return;
    this.followers = this.followers.filter((entry) => {
      if (!entry.target.active) {
        entry.shadow.destroy();
        return false;
      }
      entry.shadow.setPosition(entry.target.x, entry.target.y + entry.offsetY);
      entry.shadow.setVisible(entry.target.visible);
      return true;
    });
  }
}

/** Short horizontal wobble, e.g. when a tree takes an axe hit. */
export function shake(scene: Phaser.Scene, target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject) {
  const baseX = (target as unknown as { x: number }).x;
  scene.tweens.add({
    targets: target,
    x: { from: baseX - 1.5, to: baseX + 1.5 },
    duration: 45,
    yoyo: true,
    repeat: 2,
    onComplete: () => {
      (target as unknown as { x: number }).x = baseX;
    },
  });
}

/**
 * Make sure objects created after the HUD camera was set up are not drawn by
 * it: anything that scrolls with the world belongs to the main camera only.
 */
export function routeLateObjectsToWorldCamera(scene: Phaser.Scene, uiCamera: Phaser.Cameras.Scene2D.Camera) {
  const pending: Phaser.GameObjects.GameObject[] = [];
  const onAdded = (object: Phaser.GameObjects.GameObject) => pending.push(object);
  const flush = () => {
    if (pending.length === 0) return;
    for (const object of pending.splice(0)) {
      const scroll = (object as unknown as { scrollFactorX?: number }).scrollFactorX;
      if (object.active && scroll !== 0) uiCamera.ignore(object);
    }
  };
  scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded);
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, flush);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded);
    scene.events.off(Phaser.Scenes.Events.PRE_RENDER, flush);
  });
}
