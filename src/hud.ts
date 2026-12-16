import { INVENTORY_ITEMS, type Inventory } from "./inventory";
import { renderItemIcons } from "./render/itemIcons";

export interface HudState {
  hp: number;
  maxHp: number;
  kills: number;
  coins?: number;
  clock?: string;
  night?: boolean;
}

export type InventoryModalPage = "equipment" | "save";

export interface InventoryModalState {
  visible: boolean;
  page: InventoryModalPage;
  inventory: Inventory;
  coins: number;
  selectedIndex: number;
  armorEquipped: boolean;
  shieldRaised: boolean;
  saveStatus: string;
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
let currentCanvas: HTMLCanvasElement | null = null;
const BASE_WIDTH = 800;
const BASE_HEIGHT = 600;
const lines = new Map<string, LineEntry>();
let inventoryBar: HTMLDivElement | null = null;
let inventorySlots: HTMLDivElement[] = [];
let inventoryKeys: HTMLSpanElement[] = [];
let inventoryLabels: HTMLSpanElement[] = [];
let inventorySelectHandler: ((index: number) => void) | null = null;
let inventoryModal: HTMLDivElement | null = null;
let modalPanel: HTMLDivElement | null = null;
let modalTitle: HTMLHeadingElement | null = null;
let modalContent: HTMLDivElement | null = null;
let modalFooter: HTMLDivElement | null = null;
let modalSaveButton: HTMLButtonElement | null = null;
let modalSaveStatus: HTMLDivElement | null = null;
let modalSaveHandler: (() => string) | null = null;
let modalCloseHandler: (() => void) | null = null;
let hudSuppressed = false;

export function initHud(canvas: HTMLCanvasElement) {
  if (root) return;
  currentCanvas = canvas;

  root = document.createElement("div");
  root.id = "dom-hud";
  Object.assign(root.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: "100000",
    fontFamily: "monospace",
  });
  document.body.appendChild(root);
  createInventoryBar();
  createInventoryModal();

  window.addEventListener("resize", syncLayout);
  syncLayout();
}

// The HUD is laid out on an 800x600 page, fitted (and centred) inside the canvas.
function getScale(): number {
  if (!currentCanvas) return 1;
  const rect = currentCanvas.getBoundingClientRect();
  return Math.min(rect.width / BASE_WIDTH, rect.height / BASE_HEIGHT);
}

function syncLayout() {
  if (!root || !currentCanvas) return;
  const rect = currentCanvas.getBoundingClientRect();
  const scale = getScale();
  const width = BASE_WIDTH * scale;
  const height = BASE_HEIGHT * scale;
  root.style.left = `${rect.left + (rect.width - width) / 2}px`;
  root.style.top = `${rect.top + (rect.height - height) / 2}px`;
  root.style.width = `${width}px`;
  root.style.height = `${height}px`;

  for (const entry of lines.values()) applyLine(entry, scale);
  if (inventoryBar) {
    Object.assign(inventoryBar.style, {
      left: `${8 * scale}px`,
      right: `${8 * scale}px`,
      bottom: `${8 * scale}px`,
      height: `${46 * scale}px`,
      gap: `${3 * scale}px`,
      padding: `${3 * scale}px`,
    });
    for (const label of inventoryLabels) {
      label.style.fontSize = `${Math.max(7, 8 * scale)}px`;
    }
    for (const key of inventoryKeys) {
      key.style.fontSize = `${Math.max(6, 6 * scale)}px`;
    }
  }
  if (modalTitle) modalTitle.style.fontSize = `${Math.max(18, 24 * scale)}px`;
  if (modalContent) modalContent.style.fontSize = `${Math.max(12, 16 * scale)}px`;
  if (modalFooter) modalFooter.style.fontSize = `${Math.max(10, 12 * scale)}px`;
  if (modalSaveButton) modalSaveButton.style.fontSize = `${Math.max(12, 16 * scale)}px`;
}

function createInventoryBar() {
  if (!root || inventoryBar) return;

  inventoryBar = document.createElement("div");
  inventoryBar.setAttribute("aria-label", "Inventory items");
  Object.assign(inventoryBar.style, {
    position: "absolute",
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: `repeat(${INVENTORY_ITEMS.length}, minmax(0, 1fr))`,
    background: "rgba(18, 15, 26, 0.96)",
    border: "1px solid #d7c994",
    borderRadius: "4px",
    pointerEvents: "auto",
  });

  inventorySlots = [];
  inventoryKeys = [];
  inventoryLabels = [];
  const icons = renderItemIcons(INVENTORY_ITEMS.map((item) => item.id));
  for (const [index, item] of INVENTORY_ITEMS.entries()) {
    const slot = document.createElement("div");
    Object.assign(slot.style, {
      minWidth: "0",
      position: "relative",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      border: "1px solid #756447",
      borderRadius: "2px",
      color: "#fff2b3",
      fontFamily: "monospace",
      lineHeight: "1.2",
      overflow: "hidden",
      cursor: "pointer",
    });
    slot.tabIndex = 0;
    slot.setAttribute("role", "button");
    slot.setAttribute("aria-label", `Select ${item.label} with ${index === 9 ? "0" : index === 10 ? "-" : index + 1}`);
    slot.addEventListener("click", () => inventorySelectHandler?.(index));
    slot.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        inventorySelectHandler?.(index);
      }
    });

    const key = document.createElement("span");
    key.textContent = index === 9 ? "0" : index === 10 ? "-" : String(index + 1);
    Object.assign(key.style, {
      position: "absolute",
      left: "2px",
      top: "1px",
      color: "#b8aa87",
      fontSize: "6px",
    });

    const label = document.createElement("span");
    label.textContent = item.label;
    Object.assign(label.style, {
      maxWidth: "100%",
      whiteSpace: "nowrap",
      overflow: "hidden",
    });

    const iconUrl = icons[item.id];
    if (iconUrl) {
      const icon = document.createElement("img");
      icon.src = iconUrl;
      icon.alt = "";
      icon.draggable = false;
      Object.assign(icon.style, { height: "62%", maxWidth: "90%", objectFit: "contain", pointerEvents: "none" });
      slot.append(key, icon, label);
    } else {
      slot.append(key, label);
    }
    inventoryBar.appendChild(slot);
    inventorySlots.push(slot);
    inventoryKeys.push(key);
    inventoryLabels.push(label);
  }

  root.appendChild(inventoryBar);
}

export function updateInventoryBar(selectedIndex: number) {
  if (!inventoryBar) return;
  inventorySlots.forEach((slot, index) => {
    slot.style.borderColor = index === selectedIndex ? "#ffe08a" : "#756447";
    slot.style.background = index === selectedIndex ? "#3d3825" : "transparent";
  });
}

export function setInventorySelectHandler(handler: ((index: number) => void) | null) {
  inventorySelectHandler = handler;
}

function createInventoryModal() {
  if (!root || inventoryModal) return;

  inventoryModal = document.createElement("div");
  Object.assign(inventoryModal.style, {
    position: "absolute",
    inset: "0",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    padding: "4%",
    background: "rgba(8, 12, 16, 0.96)",
    color: "#fff2b3",
    pointerEvents: "auto",
    zIndex: "2",
    fontFamily: "monospace",
  });

  modalPanel = document.createElement("div");
  Object.assign(modalPanel.style, {
    width: "min(100%, 720px)",
    height: "min(100%, 500px)",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "4%",
    gap: "4%",
    background: "#1d2924",
    border: "3px solid #d7c994",
    borderRadius: "8px",
    boxShadow: "0 0 0 3px #10151a",
    textAlign: "center",
  });

  modalTitle = document.createElement("h1");
  Object.assign(modalTitle.style, {
    margin: "0",
    color: "#ffe08a",
  });

  modalContent = document.createElement("div");
  Object.assign(modalContent.style, {
    width: "100%",
    flex: "1",
    overflow: "auto",
    whiteSpace: "pre-line",
    lineHeight: "1.8",
    color: "#fff2b3",
  });

  modalSaveButton = document.createElement("button");
  modalSaveButton.type = "button";
  modalSaveButton.textContent = "SAVE GAME";
  Object.assign(modalSaveButton.style, {
    display: "none",
    padding: "10px 24px",
    border: "2px solid #ffe08a",
    borderRadius: "4px",
    background: "#4b6b3c",
    color: "#fffbe3",
    fontFamily: "monospace",
    fontWeight: "bold",
    cursor: "pointer",
  });
  modalSaveButton.addEventListener("click", () => {
    if (modalSaveStatus) {
      modalSaveStatus.textContent = modalSaveHandler?.() ?? "Saving is unavailable.";
    }
  });

  modalSaveStatus = document.createElement("div");
  modalSaveStatus.style.color = "#d5d4c3";

  modalFooter = document.createElement("div");
  Object.assign(modalFooter.style, {
    color: "#c5c6b7",
  });
  modalFooter.textContent = "← Armor & Weapons    → Save Game    P close";

  modalPanel.append(modalTitle, modalContent, modalSaveButton, modalSaveStatus, modalFooter);
  inventoryModal.appendChild(modalPanel);
  inventoryModal.addEventListener("click", (event) => {
    if (event.target === inventoryModal) modalCloseHandler?.();
  });
  root.appendChild(inventoryModal);
}

export function setInventoryModalHandlers(onSave: () => string, onClose: () => void) {
  modalSaveHandler = onSave;
  modalCloseHandler = onClose;
}

export function updateInventoryModal(state: InventoryModalState) {
  if (
    !inventoryModal ||
    !modalTitle ||
    !modalContent ||
    !modalSaveButton ||
    !modalSaveStatus
  ) {
    return;
  }

  inventoryModal.style.display = state.visible ? "flex" : "none";
  if (hudSuppressed !== state.visible) {
    hudSuppressed = state.visible;
    for (const entry of lines.values()) entry.el.style.visibility = hudSuppressed ? "hidden" : "visible";
    if (inventoryBar) inventoryBar.style.visibility = hudSuppressed ? "hidden" : "visible";
  }

  modalTitle.textContent = state.page === "equipment" ? "ARMOR & WEAPONS" : "SAVE GAME";
  if (state.page === "equipment") {
    const equipment = ["sword", "bow", "axe", "armor", "shield", "fishingRod"];
    const otherItems = INVENTORY_ITEMS.filter((item) => !equipment.includes(item.id));
    const equippedStatus = state.armorEquipped ? "WORN" : "not worn";
    const shieldStatus = state.shieldRaised ? "RAISED" : "lowered";
    const selectedItem = INVENTORY_ITEMS[state.selectedIndex]?.id;
    const selected = INVENTORY_ITEMS[state.selectedIndex]?.label ?? "None";
    modalContent.textContent = [
      `Coins: ${state.coins}`,
      "",
      ...INVENTORY_ITEMS.filter((item) => equipment.includes(item.id)).map((item) => {
        const status =
          item.id === "armor" && state.armorEquipped
            ? ` — ${equippedStatus}`
            : item.id === "shield" && selectedItem === item.id
              ? ` — EQUIPPED, ${shieldStatus} (C)`
              : item.id === "shield" && state.inventory.shield > 0
                ? ` — ${shieldStatus} (C)`
                : ["sword", "bow", "axe", "fishingRod"].includes(item.id) &&
                    selectedItem === item.id
                  ? " — EQUIPPED"
                  : "";
        return `${item.label}: ${state.inventory[item.id]}${status}`;
      }),
      "",
      ...otherItems.map((item) => `${item.label}: ${state.inventory[item.id]}`),
      "",
      `Selected: ${selected}`,
    ].join("\n");
    modalSaveButton.style.display = "none";
    modalSaveStatus.textContent = "";
  } else {
    modalContent.textContent =
      "Save your items, equipment, health, quests, chests, and village location in this browser.";
    modalSaveButton.style.display = "inline-block";
    if (!modalSaveStatus.textContent) modalSaveStatus.textContent = state.saveStatus;
  }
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
    if (key === "hp" || key === "kills" || key === "money" || key === "clock") continue;
    entry.el.style.display = "none";
    entry.el.textContent = "";
  }
}

export function updateHud(state: HudState) {
  // Re-synced every frame (not just on resize events) so the overlay can
  // never drift stale relative to the canvas, regardless of how reliably
  // the host fires resize notifications.
  syncLayout();
  setHearts(state.hp, state.maxHp);
  setHudLine("kills", `Kills: ${state.kills}`, { x: 6, y: 18, fontSize: 10 });
  setHudLine("money", `Coins: ${state.coins ?? 0}`, {
    x: 794,
    y: 6,
    originX: 1,
    fontSize: 10,
    color: "#ffe08a",
  });
  if (state.clock) {
    setHudLine("clock", state.clock, {
      x: 794,
      y: 18,
      originX: 1,
      fontSize: 10,
      color: state.night ? "#b9c8ff" : "#fff6c8",
    });
  }
}

// Pixel heart, 7x6. Each heart shows full, half or empty.
const HEART_ROWS = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
const heartRects = (color: string) =>
  HEART_ROWS.flatMap((row, y) =>
    [...row].map((cell, x) => (cell === "X" ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>` : "")),
  ).join("");
const HEART_EMPTY = heartRects("#3b2430");
const HEART_FULL = heartRects("#e8434b");
const HEART_SHINE = `<rect x="1" y="1" width="1" height="1" fill="#ffb3b8"/>`;
let lastHearts = "";

/** Draws the health bar as hearts; hp counts hearts and moves in halves. */
function setHearts(hp: number, maxHp: number) {
  if (!root) return;
  const key = `${hp}/${maxHp}`;
  const entry = ensureLine("hp", { x: 6, y: 5, fontSize: 10 });
  if (key !== lastHearts) {
    lastHearts = key;
    const hearts: string[] = [];
    for (let i = 0; i < maxHp; i++) {
      const fill = Math.max(0, Math.min(1, hp - i));
      // Half hearts clip the red to the left 3.5 pixels.
      const clipWidth = fill >= 1 ? 7 : fill >= 0.5 ? 3.5 : 0;
      hearts.push(
        `<svg viewBox="0 0 7 6" width="1.4em" height="1.2em" shape-rendering="crispEdges" style="margin-right:0.2em;filter:drop-shadow(1px 1px 0 #000)">` +
          `${HEART_EMPTY}<svg x="0" y="0" width="${clipWidth}" height="6">${HEART_FULL}${clipWidth ? HEART_SHINE : ""}</svg></svg>`,
      );
    }
    entry.el.innerHTML = hearts.join("");
    entry.el.setAttribute("aria-label", `Health ${hp} of ${maxHp} hearts`);
  }
  entry.el.style.display = "flex";
  applyLine(entry, getScale());
}
