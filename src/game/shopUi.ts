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
  /** A small box on top of the shop (e.g. "how many do you want to sell?"). */
  popup?: ShopPopup;
  /** Small tiles that all fit on one screen (no scrolling); a tile's note shows at the bottom when you point at it. */
  compact?: boolean;
  /** Trying something on: the shop slides to the right and the screen stays clear, so you can see yourself. */
  peek?: boolean;
  /** A picture shown first, before the boxes (the warp stone's map of the islands). */
  map?: HTMLCanvasElement;
  /** Words under the picture. */
  mapLegend?: string;
}

export interface ShopPopup {
  title: string;
  icon?: string;
  /** The big number in the middle. */
  amount: string;
  lines: string[];
  buttons: Array<{ label: string; disabled?: boolean; primary?: boolean; onPick: () => void }>;
}

let panel: HTMLDivElement | undefined;
let lastKey = "";
/** The slots currently on screen, so clicks reach the latest actions. */
let liveSlots: ShopSlot[] = [];
let livePopup: ShopPopup | undefined;

function popupBox(popup: ShopPopup): HTMLDivElement {
  const cover = document.createElement("div");
  Object.assign(cover.style, { position: "fixed", inset: "0", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.55)" });
  const box = document.createElement("div");
  Object.assign(box.style, {
    width: "min(90vw, 360px)",
    padding: "18px 20px",
    background: "#22322b",
    border: "3px solid #9fe6a0",
    borderRadius: "8px",
    boxShadow: "0 0 0 3px #10151a, 0 8px 30px rgba(0,0,0,.7)",
    textAlign: "center",
  });
  const title = document.createElement("div");
  title.textContent = popup.title;
  Object.assign(title.style, { fontSize: "17px", fontWeight: "bold", color: "#ffe08a", marginBottom: "8px" });
  box.appendChild(title);
  if (popup.icon) {
    const img = document.createElement("img");
    img.src = popup.icon;
    img.alt = "";
    Object.assign(img.style, { width: "56px", height: "56px", objectFit: "contain" });
    box.appendChild(img);
  }
  const amount = document.createElement("div");
  amount.textContent = popup.amount;
  Object.assign(amount.style, {
    fontSize: "34px",
    fontWeight: "bold",
    color: "#fff2b3",
    margin: "6px auto",
    padding: "4px 0",
    width: "140px",
    border: "2px solid #d7c994",
    borderRadius: "4px",
    background: "#141c18",
  });
  box.appendChild(amount);
  for (const line of popup.lines) {
    const l = document.createElement("div");
    l.textContent = line;
    Object.assign(l.style, { color: "#d8ccaa", fontSize: "12px", margin: "4px 0" });
    box.appendChild(l);
  }
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", gap: "6px", justifyContent: "center", flexWrap: "wrap", marginTop: "12px" });
  popup.buttons.forEach((btn, index) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = btn.label;
    b.disabled = !!btn.disabled;
    Object.assign(b.style, {
      padding: "7px 12px",
      border: `2px solid ${btn.primary ? "#9fe6a0" : "#d7c994"}`,
      borderRadius: "4px",
      background: btn.primary ? "#3d6b45" : "#2c3b34",
      color: "#fff2b3",
      fontFamily: "monospace",
      fontWeight: "bold",
      cursor: btn.disabled ? "default" : "pointer",
      opacity: btn.disabled ? "0.5" : "1",
    });
    b.addEventListener("click", () => {
      const live = livePopup?.buttons[index];
      if (live && !live.disabled) live.onPick();
    });
    row.appendChild(b);
  });
  box.appendChild(row);
  cover.appendChild(box);
  return cover;
}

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

/** In compact mode: where a tile's note shows when you point at it. */
let hoverLine: HTMLDivElement | undefined;

function compactSectionBox(section: ShopSection): HTMLDivElement {
  const column = document.createElement("div");
  Object.assign(column.style, { flex: "1 1 100%" });
  const heading = document.createElement("div");
  heading.textContent = section.title;
  Object.assign(heading.style, { color: section.color ?? "#ffe08a", fontWeight: "bold", fontSize: "13px", margin: "0 0 4px" });
  column.appendChild(heading);
  const grid = document.createElement("div");
  Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "4px" });
  for (const slot of section.slots) {
    const index = liveSlots.push(slot) - 1;
    const cell = document.createElement("button");
    cell.type = "button";
    cell.disabled = slot.disabled;
    cell.title = slot.note;
    Object.assign(cell.style, {
      display: "flex",
      alignItems: "center",
      gap: "5px",
      padding: "3px 6px",
      border: `2px solid ${slot.active ? "#9fe6a0" : "#d7c994"}`,
      borderRadius: "4px",
      background: slot.active ? "#2f4a34" : "#2c3b34",
      color: "#fff2b3",
      fontFamily: "monospace",
      fontSize: "12px",
      fontWeight: "bold",
      textAlign: "left",
      cursor: "pointer",
      overflow: "hidden",
      whiteSpace: "nowrap",
    });
    const text = document.createElement("span");
    text.textContent = `${slot.key ? slot.key + " " : ""}${slot.emoji ?? ""} ${slot.label}`;
    Object.assign(text.style, { overflow: "hidden", textOverflow: "ellipsis" });
    cell.appendChild(text);
    const showNote = () => {
      if (hoverLine) hoverLine.textContent = `${slot.emoji ?? ""} ${slot.label}: ${slot.note}`;
    };
    cell.addEventListener("mouseenter", showNote);
    cell.addEventListener("focus", showNote);
    cell.addEventListener("click", () => {
      const live = liveSlots[index];
      if (live && !live.disabled) live.onPick();
    });
    grid.appendChild(cell);
  }
  column.appendChild(grid);
  return column;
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
  livePopup = view.popup;
  const key = JSON.stringify(view);
  if (key === lastKey) return;
  lastKey = key;
  liveSlots = [];
  el.replaceChildren();
  Object.assign(el.style, view.peek
    ? { background: "rgba(8, 12, 16, 0.15)", justifyContent: "flex-end", padding: "0 1vw" }
    : { background: "rgba(8, 12, 16, 0.9)", justifyContent: "center", padding: "0" });
  const box = document.createElement("div");
  Object.assign(box.style, {
    width: view.peek ? "min(44vw, 560px)" : "min(96vw, 1150px)",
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
  if (view.compact) columns.style.gap = "10px";
  if (view.map) {
    const wrap = document.createElement("div");
    Object.assign(wrap.style, { flex: "0 0 auto", width: "min(46vw, 430px)", background: "#152029", border: "2px solid #756447", borderRadius: "6px", padding: "6px", boxSizing: "border-box" });
    Object.assign(view.map.style, { width: "100%", height: "auto", display: "block", borderRadius: "4px" });
    wrap.appendChild(view.map);
    if (view.mapLegend) {
      const legend = document.createElement("div");
      legend.textContent = view.mapLegend;
      Object.assign(legend.style, { color: "#d8ccaa", fontSize: "11px", marginTop: "5px", lineHeight: "1.5" });
      wrap.appendChild(legend);
    }
    columns.appendChild(wrap);
  }
  for (const section of view.sections) columns.appendChild(view.compact ? compactSectionBox(section) : sectionBox(section));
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
  if (view.compact) {
    hoverLine = document.createElement("div");
    hoverLine.textContent = "Point at an island to see what's there.";
    Object.assign(hoverLine.style, { marginTop: "10px", color: "#ffe08a", fontSize: "12px", minHeight: "1.3em", textAlign: "center" });
    box.appendChild(hoverLine);
    footer.style.marginTop = "6px";
  }
  box.appendChild(footer);
  el.appendChild(box);
  if (view.compact) {
    // Shrink the whole box until it fits on the screen, so there's nothing to scroll.
    box.style.maxHeight = "none";
    box.style.overflow = "visible";
    box.style.padding = "12px 16px";
    const room = window.innerHeight * 0.96;
    const tall = box.offsetHeight;
    if (tall > room) (box.style as CSSStyleDeclaration & { zoom: string }).zoom = String(Math.max(0.5, room / tall));
  }
  if (view.popup) el.appendChild(popupBox(view.popup));
}

export function hideShop() {
  if (panel) panel.style.display = "none";
  lastKey = "";
  liveSlots = [];
  livePopup = undefined;
}
