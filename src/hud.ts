import Phaser from "phaser";

export interface HudState {
  hp: number;
  maxHp: number;
  kills: number;
}

export interface HudLineOptions {
  x: number;
  y: number;
  originX?: number;
  originY?: number;
  fontSize?: number;
  color?: string;
  background?: string;
  padding?: number;
  maxWidth?: number;
  align?: "left" | "center" | "right";
}

interface LineEntry {
  el: HTMLDivElement;
  options: Required<HudLineOptions>;
}

const DEFAULTS: Required<HudLineOptions> = {
  x: 0,
  y: 0,
  originX: 0,
  originY: 0,
  fontSize: 10,
  color: "#ffffff",
  background: "transparent",
  padding: 0,
  maxWidth: 0,
  align: "left",
};

let root: HTMLDivElement | null = null;
let currentGame: Phaser.Game | null = null;
const lines = new Map<string, LineEntry>();

export function initHud(game: Phaser.Game) {
  if (root) return;
  currentGame = game;

  root = document.createElement("div");
  root.id = "dom-hud";
  Object.assign(root.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: "100000",
    fontFamily: "monospace",
  });
  document.body.appendChild(root);

  window.addEventListener("resize", syncLayout);
  game.scale.on(Phaser.Scale.Events.RESIZE, syncLayout);
  syncLayout();
}

function getScale(): number {
  if (!currentGame) return 1;
  const rect = currentGame.canvas.getBoundingClientRect();
  const gameWidth = typeof currentGame.config.width === "number" ? currentGame.config.width : 800;
  return rect.width / gameWidth;
}

function syncLayout() {
  if (!root || !currentGame) return;
  const rect = currentGame.canvas.getBoundingClientRect();
  root.style.left = `${rect.left}px`;
  root.style.top = `${rect.top}px`;
  root.style.width = `${rect.width}px`;
  root.style.height = `${rect.height}px`;

  const scale = getScale();
  for (const entry of lines.values()) applyLine(entry, scale);
}

// Positions via plain left/top (computed from the element's own measured
// size), not a CSS `transform` — a transform here can land the element on a
// GPU-composited layer that some environments never flush into the final
// painted frame, even though the DOM reports it as fully visible.
function applyLine(entry: LineEntry, scale: number) {
  const { el, options } = entry;
  Object.assign(el.style, {
    position: "absolute",
    width: "auto",
    height: "auto",
    fontSize: `${options.fontSize * scale}px`,
    color: options.color,
    background: options.background,
    padding: options.padding ? `${options.padding * scale}px` : "0",
    borderRadius: options.padding ? `${4 * scale}px` : "0",
    textAlign: options.align,
    lineHeight: "1.35",
    textShadow:
      options.background === "transparent"
        ? "1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000"
        : "none",
    whiteSpace: options.maxWidth > 0 ? "normal" : "nowrap",
    maxWidth: options.maxWidth > 0 ? `${options.maxWidth * scale}px` : "none",
  });

  let left = options.x * scale - el.offsetWidth * options.originX;
  let top = options.y * scale - el.offsetHeight * options.originY;

  // Clamp fully inside the visible canvas rect. The host window can be
  // shorter/narrower than the game's own coordinate space assumes (or its
  // reported size can lag behind what's actually painted), so without this
  // a bottom- or edge-anchored line can end up partly or fully outside the
  // viewport even though its "logical" position is correct.
  if (root) {
    const maxLeft = root.clientWidth - el.offsetWidth;
    const maxTop = root.clientHeight - el.offsetHeight;
    left = Math.max(0, Math.min(left, Math.max(0, maxLeft)));
    top = Math.max(0, Math.min(top, Math.max(0, maxTop)));
  }

  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function ensureLine(key: string, options: HudLineOptions): LineEntry {
  const merged: Required<HudLineOptions> = { ...DEFAULTS, ...options };
  let entry = lines.get(key);
  if (!entry) {
    const el = document.createElement("div");
    root!.appendChild(el);
    entry = { el, options: merged };
    lines.set(key, entry);
  } else {
    entry.options = merged;
  }
  return entry;
}

/** Sets (and creates, if needed) a HUD line's text and style. Pass "" to hide it. */
export function setHudLine(key: string, text: string, options: HudLineOptions) {
  if (!root) return;
  const entry = ensureLine(key, options);
  entry.el.textContent = text;
  entry.el.style.display = text ? "block" : "none";
  applyLine(entry, getScale());
}

export function setHudLineVisible(key: string, visible: boolean) {
  const entry = lines.get(key);
  if (entry) entry.el.style.display = visible ? "block" : "none";
}

/**
 * Hides every HUD line except persistent ones (hp/kills). Scenes rebuild
 * from scratch on restart/transition, but this module's state is global, so
 * each scene should call this on create() to avoid showing a stale line
 * (e.g. an NPC prompt) left behind by whichever scene ran before it.
 */
export function resetTransientHudLines() {
  for (const [key, entry] of lines) {
    if (key === "hp" || key === "kills") continue;
    entry.el.style.display = "none";
    entry.el.textContent = "";
  }
}

export function updateHud(state: HudState) {
  // Re-synced every frame (not just on resize events) so the overlay can
  // never drift stale relative to the canvas, regardless of how reliably
  // the host fires resize notifications.
  syncLayout();
  setHudLine("hp", `HP: ${state.hp}/${state.maxHp}`, { x: 6, y: 6, fontSize: 10 });
  setHudLine("kills", `Kills: ${state.kills}`, { x: 6, y: 18, fontSize: 10 });
}
