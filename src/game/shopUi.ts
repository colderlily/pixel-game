// A screen of item boxes: the Market Keeper's shop (buy, upgrades, hats, sell)
// and a chest (what's inside, and your bag). Tap a slot or press its key.

export interface ShopSlot {
  /** Key shown on the slot, if it has one. */
  key: string;
  label: string;
  /** A picture of the item, or an emoji when there's no picture. */
  icon?: string;
  emoji?: string;
  /** Price line, e.g. "40 coins" or "Take 1". */
  price: string;
  /** Small line under the price, e.g. "You have 2" or what an upgrade does. */
  note: string;
  /** Greyed out: can't afford it, already have it, or nothing there. */
  disabled: boolean;
  /** Highlighted (e.g. the hat you're wearing). */
  active?: boolean;
  onPick: () => void;
}

export interface ShopSection {
  title: string;
  slots: ShopSlot[];
  /** Shown when the box has nothing in it. */
  empty?: string;
  /** Price text color. */
  color?: string;
}

export interface ShopView {
  title: string;
  coins: number;
  message: string;
  sections: ShopSection[];
  footer: string;
  note?: string;
  /** Page tabs across the top (the shop): the box shown is tabs[current]. */
  tabs?: { titles: string[]; current: number; onPick: (index: number) => void };
}

let panel: HTMLDivElement | undefined;
let lastKey = "";
/** The slots currently on screen, so clicks reach the latest actions. */
let liveSlots: ShopSlot[] = [];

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

function sectionBox(section: ShopSection): HTMLDivElement {
  const column = document.createElement("div");
  Object.assign(column.style, { flex: "1 1 300px", minWidth: "260px" });
  const heading = document.createElement("div");
  heading.textContent = section.title;
  Object.assign(heading.style, { color: "#ffe08a", fontWeight: "bold", fontSize: "15px", margin: "0 0 8px" });
  column.appendChild(heading);
  const grid = document.createElement("div");
  Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: "8px" });
  for (const slot of section.slots) {
    const index = liveSlots.push(slot) - 1;
    const cell = document.createElement("button");
    cell.type = "button";
    cell.disabled = slot.disabled;
    cell.title = slot.note;
    Object.assign(cell.style, {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "3px",
      padding: "8px 4px",
      border: `2px solid ${slot.active ? "#9fe6a0" : slot.disabled ? "#5a5240" : "#d7c994"}`,
      borderRadius: "4px",
      background: slot.active ? "#2f4a34" : slot.disabled ? "#232a26" : "#2c3b34",
      color: slot.disabled ? "#8a8470" : "#fff2b3",
      fontFamily: "monospace",
      fontSize: "12px",
      cursor: slot.disabled ? "default" : "pointer",
      opacity: slot.disabled && !slot.active ? "0.7" : "1",
    });
    if (slot.key) {
      const key = document.createElement("span");
      key.textContent = slot.key;
      Object.assign(key.style, { position: "absolute", left: "5px", top: "3px", color: "#b8aa87", fontSize: "11px" });
      cell.appendChild(key);
    }
    if (slot.icon) {
      const img = document.createElement("img");
      img.src = slot.icon;
      img.alt = "";
      Object.assign(img.style, { width: "44px", height: "44px", objectFit: "contain" });
      cell.appendChild(img);
    } else {
      const emoji = document.createElement("span");
      emoji.textContent = slot.emoji ?? "❔";
      Object.assign(emoji.style, { fontSize: "32px", lineHeight: "44px", height: "44px" });
      cell.appendChild(emoji);
    }
    const name = document.createElement("span");
    name.textContent = slot.label;
    Object.assign(name.style, { fontWeight: "bold", textAlign: "center" });
    const price = document.createElement("span");
    price.textContent = slot.price;
    Object.assign(price.style, { color: section.color ?? "#ffd84a" });
    const note = document.createElement("span");
    note.textContent = slot.note;
    Object.assign(note.style, { color: "#b8aa87", fontSize: "10px", textAlign: "center" });
    cell.append(name, price, note);
    cell.addEventListener("click", () => {
      const live = liveSlots[index];
      if (live && !live.disabled) live.onPick();
    });
    grid.appendChild(cell);
  }
  column.appendChild(grid);
  if (section.slots.length === 0 && section.empty) {
    const empty = document.createElement("div");
    empty.textContent = section.empty;
    Object.assign(empty.style, { color: "#9a947c" });
    column.appendChild(empty);
  }
  return column;
}

/** Show (or redraw) the screen. Only rebuilds when something on it changed. */
export function showShop(view: ShopView) {
  const el = ensurePanel();
  el.style.display = "flex";
  const key = JSON.stringify(view);
  if (key === lastKey) return;
  lastKey = key;
  liveSlots = [];
  el.replaceChildren();
  const box = document.createElement("div");
  Object.assign(box.style, {
    width: "min(96vw, 1150px)",
    maxHeight: "92vh",
    overflow: "auto",
    boxSizing: "border-box",
    padding: "18px 20px",
    background: "#1d2924",
    border: "3px solid #d7c994",
    borderRadius: "8px",
    boxShadow: "0 0 0 3px #10151a, 0 8px 30px rgba(0,0,0,.6)",
  });
  const top = document.createElement("div");
  Object.assign(top.style, { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "4px" });
  const title = document.createElement("div");
  title.textContent = view.title;
  Object.assign(title.style, { fontSize: "20px", fontWeight: "bold", color: "#ffe08a" });
  const coins = document.createElement("div");
  coins.textContent = `🪙 ${view.coins} coins`;
  Object.assign(coins.style, { fontSize: "16px", color: "#ffd84a" });
  top.append(title, coins);
  const greeting = document.createElement("div");
  greeting.textContent = view.message;
  Object.assign(greeting.style, { color: "#d8ccaa", margin: "0 0 14px", minHeight: "1.3em" });
  const columns = document.createElement("div");
  Object.assign(columns.style, { display: "flex", gap: "20px 24px", flexWrap: "wrap", alignItems: "flex-start" });
  for (const section of view.sections) columns.appendChild(sectionBox(section));
  if (view.tabs) {
    // One box at a time; tabs (or ← →) switch between them.
    const tabs = view.tabs;
    const bar = document.createElement("div");
    Object.assign(bar.style, { display: "flex", gap: "6px", flexWrap: "wrap", margin: "0 0 12px", alignItems: "center" });
    const arrow = (text: string, delta: number) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      Object.assign(b.style, { padding: "6px 10px", border: "2px solid #756447", borderRadius: "4px", background: "#232a26", color: "#fff2b3", fontFamily: "monospace", cursor: "pointer" });
      b.addEventListener("click", () => tabs.onPick((tabs.current + delta + tabs.titles.length) % tabs.titles.length));
      return b;
    };
    bar.appendChild(arrow("←", -1));
    tabs.titles.forEach((t, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = t;
      const on = i === tabs.current;
      Object.assign(b.style, {
        padding: "6px 14px",
        border: "2px solid #ffe08a",
        borderRadius: "4px",
        background: on ? "#ffe08a" : "#2c3b34",
        color: on ? "#1d2924" : "#fff2b3",
        fontFamily: "monospace",
        fontWeight: "bold",
        cursor: "pointer",
      });
      b.addEventListener("click", () => tabs.onPick(i));
      bar.appendChild(b);
    });
    bar.appendChild(arrow("→", 1));
    box.append(top, greeting, bar, columns);
  } else {
    box.append(top, greeting, columns);
  }
  if (view.note) {
    const note = document.createElement("div");
    note.textContent = view.note;
    Object.assign(note.style, { marginTop: "10px", color: "#9a947c", fontSize: "11px" });
    box.appendChild(note);
  }
  const footer = document.createElement("div");
  footer.textContent = view.footer;
  Object.assign(footer.style, { marginTop: "14px", color: "#b8aa87", fontSize: "12px", textAlign: "center" });
  box.appendChild(footer);
  el.appendChild(box);
}

export function hideShop() {
  if (panel) panel.style.display = "none";
  lastKey = "";
  liveSlots = [];
}
