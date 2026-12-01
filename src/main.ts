import Phaser from "phaser";
import "./style.css";
import { MainScene } from "./scenes/MainScene";
import { InteriorScene } from "./scenes/InteriorScene";
import { initHud } from "./hud";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "app",
  width: 800,
  height: 600,
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 800,
    height: 600,
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [MainScene, InteriorScene],
};

const game = new Phaser.Game(config);
initHud(game);
