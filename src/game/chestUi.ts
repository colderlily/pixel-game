// The chest screen: your stuff in one box, the chest's 50 slots in the other.
// Tap an item to pick it up, then tap an empty chest slot to put it there
// (or tap a chest item, then your box, to take it).

import type { InventoryItemId } from "../inventory";

export interface ChestCell {
  id: InventoryItemId;
  label: string;
  count: number;
  icon?: string;
}

export interface ChestView {
  message: string;
  /** One cell per kind of item you're carrying. */
  bag: ChestCell[];
  /** Always 50 slots; null is an empty slot. */
  chest: Array<ChestCell | null>;
  /** What you've picked up: an item in your bag, or a chest slot. */
  picked?: { from: "bag"; id: InventoryItemId } | { from: "chest"; index: number };
}

export interface ChestHandlers {
  /** The TAKE EVERYTHING button: everything in the chest goes into your stuff. */
  takeAll?: () => void;
  /** Tapped a bag item (or an empty bag slot: id undefined). */
  bag: (id: InventoryItemId | undefined) => void;
  chest: (index: number) => void;
}

let panel: HTMLDivElement | undefined;
let lastKey = "";
let handlers: ChestHandlers | undefined;

/** Bag cells shown at least this many, so there's always empty space to drop things into. */
const BAG_SLOTS = 20;

function ensurePanel(): HTMLDivElement {
  if (panel) return panel;
  panel = document.createElement("div");
  Object.assign(panel.style, {
    position: "fixed",
    inset: "0",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(8, 12, 16, 0.9)",
    zIndex: "100000",
    fontFamily: "monospace",
    color: "#fff2b3",
  });
  document.body.appendChild(panel);
  return panel;
}

function cell(item: ChestCell | null, picked: boolean, onTap: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  Object.assign(b.style, {
    position: "relative",
    width: "100%",
    aspectRatio: "1 / 1",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "2px",
    border: `2px solid ${picked ? "#9fe6a0" : item ? "#d7c994" : "#4a4434"}`,
    borderRadius: "4px",
    background: picked ? "#2f4a34" : item ? "#2c3b34" : "#1a201d",
    boxShadow: picked ? "0 0 8px #9fe6a0" : "none",
    color: "#fff2b3",
    fontFamily: "monospace",
    fontSize: "10px",
    cursor: "pointer",
    overflow: "hidden",
  });
  if (item) {
    b.title = item.label;
    if (item.icon) {
      const img = document.createElement("img");
      img.src = item.icon;
      img.alt = "";
      Object.assign(img.style, { width: "62%", height: "62%", objectFit: "contain", pointerEvents: "none" });
      b.appendChild(img);
    }
    const name = document.createElement("span");
    name.textContent = item.label;
    Object.assign(name.style, { maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
    const count = document.createElement("span");
    count.textContent = `×${item.count}`;
    Object.assign(count.style, { position: "absolute", right: "3px", top: "2px", color: "#ffe08a", fontWeight: "bold", fontSize: "11px" });
    b.append(name, count);
  }
  b.addEventListener("click", onTap);
  return b;
}

function box(title: string, cells: HTMLButtonElement[], columns: number): HTMLDivElement {
  const wrap = document.createElement("div");
  Object.assign(wrap.style, { flex: "1 1 340px", minWidth: "280px" });
  const heading = document.createElement("div");
  heading.textContent = title;
  Object.assign(heading.style, { color: "#ffe08a", fontWeight: "bold", fontSize: "15px", margin: "0 0 8px" });
  const grid = document.createElement("div");
  Object.assign(grid.style, { display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: "6px" });
  grid.append(...cells);
  wrap.append(heading, grid);
  return wrap;
}

export function showChest(view: ChestView, on: ChestHandlers) {
  handlers = on;
  const el = ensurePanel();
  el.style.display = "flex";
  const key = JSON.stringify(view);
  if (key === lastKey) return;
  lastKey = key;
  el.replaceChildren();
  const frame = document.createElement("div");
  Object.assign(frame.style, {
    width: "min(96vw, 1000px)",
    maxHeight: "92vh",
    overflow: "auto",
    boxSizing: "border-box",
    padding: "18px 20px",
    background: "#1d2924",
    border: "3px solid #d7c994",
    borderRadius: "8px",
    boxShadow: "0 0 0 3px #10151a, 0 8px 30px rgba(0,0,0,.6)",
  });
  const title = document.createElement("div");
  title.textContent = "🧰 CHEST";
  Object.assign(title.style, { fontSize: "20px", fontWeight: "bold", color: "#ffe08a", marginBottom: "4px" });
  const message = document.createElement("div");
  message.textContent = view.message;
  Object.assign(message.style, { color: "#d8ccaa", margin: "0 0 14px", minHeight: "1.3em" });

  const picked = view.picked;
  const bagCells = view.bag.map((item) => cell(item, picked?.from === "bag" && picked.id === item.id, () => handlers?.bag(item.id)));
  for (let i = view.bag.length; i < BAG_SLOTS; i++) bagCells.push(cell(null, false, () => handlers?.bag(undefined)));
  const chestCells = view.chest.map((item, index) => cell(item, picked?.from === "chest" && picked.index === index, () => handlers?.chest(index)));

  // One button to take everything out of the chest at once.
  const hasStuff = view.chest.some((c) => c);
  const takeAll = document.createElement("button");
  takeAll.textContent = hasStuff ? "📥 TAKE EVERYTHING" : "📥 The chest is empty";
  takeAll.disabled = !hasStuff;
  Object.assign(takeAll.style, {
    display: "block", margin: "0 0 14px", padding: "10px 22px", fontSize: "16px", fontWeight: "bold", fontFamily: "inherit",
    borderRadius: "8px", border: "2px solid #ffe08a", cursor: hasStuff ? "pointer" : "default",
    background: hasStuff ? "linear-gradient(#5aa84a, #3a7a32)" : "#3a3a36", color: hasStuff ? "#fff" : "#8a8a80",
  });
  takeAll.addEventListener("click", () => handlers?.takeAll?.());

  const columns = document.createElement("div");
  Object.assign(columns.style, { display: "flex", gap: "24px", flexWrap: "wrap", alignItems: "flex-start" });
  columns.append(box("🎒 YOUR STUFF", bagCells, 5), box("🧰 THE CHEST (50 slots)", chestCells, 5));

  const note = document.createElement("div");
  note.textContent = "The tool in your hand and armor you're wearing stay with you.";
  Object.assign(note.style, { marginTop: "10px", color: "#9a947c", fontSize: "11px" });
  const footer = document.createElement("div");
  footer.textContent = "Tap an item, then tap where it goes · E, B or Esc to close the chest";
  Object.assign(footer.style, { marginTop: "12px", color: "#b8aa87", fontSize: "12px", textAlign: "center" });
  frame.append(title, message, takeAll, columns, note, footer);
  el.appendChild(frame);
}

export function hideChest() {
  if (panel) panel.style.display = "none";
  lastKey = "";
  handlers = undefined;
}
