import Phaser from "phaser";
import "./style.css";
import { MainScene } from "./scenes/MainScene";
import { InteriorScene } from "./scenes/InteriorScene";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "app",
  width: 800,
  height: 600,
  pixelArt: true,
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [MainScene, InteriorScene],
};

new Phaser.Game(config);
