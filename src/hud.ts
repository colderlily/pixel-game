import Phaser from "phaser";

export interface HudState {
  hp: number;
  maxHp: number;
  kills: number;
}

let root: HTMLDivElement | null = null;
let hpEl: HTMLDivElement;
let killsEl: HTMLDivElement;

export function initHud(game: Phaser.Game) {
  if (root) return;

  root = document.createElement("div");
  root.id = "dom-hud";
  Object.assign(root.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: "100000",
    fontFamily: "monospace",
    color: "#ffffff",
  });

  hpEl = document.createElement("div");
  killsEl = document.createElement("div");
  for (const el of [hpEl, killsEl]) {
    Object.assign(el.style, {
      position: "absolute",
      textShadow: "1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000",
      whiteSpace: "nowrap",
    });
  }
  root.appendChild(hpEl);
  root.appendChild(killsEl);
  document.body.appendChild(root);

  const sync = () => {
    const canvas = game.canvas;
    const rect = canvas.getBoundingClientRect();
    const gameWidth = typeof game.config.width === "number" ? game.config.width : 800;
    const scale = rect.width / gameWidth;

    root!.style.left = `${rect.left}px`;
    root!.style.top = `${rect.top}px`;
    root!.style.width = `${rect.width}px`;
    root!.style.height = `${rect.height}px`;

    hpEl.style.left = `${6 * scale}px`;
    hpEl.style.top = `${6 * scale}px`;
    hpEl.style.fontSize = `${10 * scale}px`;

    killsEl.style.left = `${6 * scale}px`;
    killsEl.style.top = `${18 * scale}px`;
    killsEl.style.fontSize = `${10 * scale}px`;
  };

  sync();
  window.addEventListener("resize", sync);
  game.scale.on(Phaser.Scale.Events.RESIZE, sync);
}

export function updateHud(state: HudState) {
  if (!root) return;
  hpEl.textContent = `HP: ${state.hp}/${state.maxHp}`;
  killsEl.textContent = `Kills: ${state.kills}`;
}
