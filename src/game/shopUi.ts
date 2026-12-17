// The Market Keeper's shop screen: her goods in slots on the left, what she
// buys from you on the right. Click a slot or press its number key.

import type { InventoryItemId } from "../inventory";

export interface ShopSlot {
  /** Key shown on the slot (1-9 to buy, Q/W/E/R... to sell). */
  key: string;
  id: InventoryItemId;
  label: string;
  price: number;
  /** How many you have now. */
  have: number;
  /** Greyed out (can't afford it, or nothing to sell). */
  disabled: boolean;
}

export interface ShopView {
  coins: number;
  buy: ShopSlot[];
  sell: ShopSlot[];
  message: string;
  /** Set for the chest screen: its own titles, and no prices. */
  chest?: boolean;
}

let panel: HTMLDivElement | undefined;
let lastKey = "";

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

function slotGrid(title: string, slots: ShopSlot[], icon: (id: InventoryItemId) => string | undefined, onPick: (slot: ShopSlot, selling: boolean) => void, selling: boolean): HTMLDivElement {
  const column = document.createElement("div");
  Object.assign(column.style, { flex: "1 1 0", minWidth: "260px" });
  const heading = document.createElement("div");
  heading.textContent = title;
  Object.assign(heading.style, { color: "#ffe08a", fontWeight: "bold", fontSize: "15px", margin: "0 0 10px" });
  column.appendChild(heading);
  const grid = document.createElement("div");
  Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: "8px" });
  for (const slot of slots) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.disabled = slot.disabled;
    Object.assign(cell.style, {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "3px",
      padding: "8px 4px",
      border: `2px solid ${slot.disabled ? "#5a5240" : "#d7c994"}`,
      borderRadius: "4px",
      background: slot.disabled ? "#232a26" : "#2c3b34",
      color: slot.disabled ? "#8a8470" : "#fff2b3",
      fontFamily: "monospace",
      fontSize: "12px",
      cursor: slot.disabled ? "default" : "pointer",
      opacity: slot.disabled ? "0.7" : "1",
    });
    const key = document.createElement("span");
    key.textContent = slot.key;
    Object.assign(key.style, { position: "absolute", left: "5px", top: "3px", color: "#b8aa87", fontSize: "11px" });
    const img = document.createElement("img");
    const url = icon(slot.id);
    if (url) img.src = url;
    img.alt = "";
    Object.assign(img.style, { width: "44px", height: "44px", objectFit: "contain", imageRendering: "pixelated" });
    const name = document.createElement("span");
    name.textContent = slot.label;
    Object.assign(name.style, { fontWeight: "bold" });
    const price = document.createElement("span");
    price.textContent = slot.price < 0 ? (selling ? "Store 1" : "Take 1") : selling ? `+${slot.price} coins` : `${slot.price} coins`;
    Object.assign(price.style, { color: selling ? "#9fe6a0" : "#ffd84a" });
    const have = document.createElement("span");
    have.textContent = slot.price < 0 && !selling ? `× ${slot.have}` : `You have ${slot.have}`;
    Object.assign(have.style, { color: "#b8aa87", fontSize: "11px" });
    cell.append(key, img, name, price, have);
    cell.addEventListener("click", () => {
      if (!slot.disabled) onPick(slot, selling);
    });
    grid.appendChild(cell);
  }
  column.appendChild(grid);
  return column;
}

/** Show (or redraw) the shop. Only rebuilds when something changed. */
export function showShop(view: ShopView, icon: (id: InventoryItemId) => string | undefined, onPick: (slot: ShopSlot, selling: boolean) => void) {
  const el = ensurePanel();
  el.style.display = "flex";
  const key = JSON.stringify(view);
  if (key === lastKey) return;
  lastKey = key;
  el.replaceChildren();
  const box = document.createElement("div");
  Object.assign(box.style, {
    width: "min(96vw, 1100px)",
    maxHeight: "90vh",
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
  title.textContent = view.chest ? "🧰 CHEST" : "🛒 GREENMEADOW MARKET";
  Object.assign(title.style, { fontSize: "20px", fontWeight: "bold", color: "#ffe08a" });
  const coins = document.createElement("div");
  coins.textContent = `🪙 ${view.coins} coins`;
  Object.assign(coins.style, { fontSize: "16px", color: "#ffd84a" });
  top.append(title, coins);
  const greeting = document.createElement("div");
  greeting.textContent = view.message || (view.chest ? "Tap something in the chest to take it, or tap something in your bag to put it in." : "Market Keeper: Welcome! Take a look at what I've got.");
  Object.assign(greeting.style, { color: "#d8ccaa", margin: "0 0 14px", minHeight: "1.3em" });
  const columns = document.createElement("div");
  Object.assign(columns.style, { display: "flex", gap: "20px", flexWrap: "wrap" });
  columns.style.alignItems = "flex-start";
  columns.append(
    slotGrid(view.chest ? "IN THE CHEST" : "BUY", view.buy, icon, onPick, false),
    slotGrid(view.chest ? "YOUR BAG (click to store)" : "SELL", view.sell, icon, onPick, true),
  );
  if (view.chest && view.buy.length === 0) {
    const empty = document.createElement("div");
    empty.textContent = "The chest is empty.";
    Object.assign(empty.style, { color: "#9a947c" });
    columns.firstChild?.appendChild(empty);
  }
  const handNote = document.createElement("div");
  handNote.textContent = view.chest
    ? "The tool in your hand and armor you're wearing stay with you."
    : "The tool in your hand and armor you're wearing aren't counted for selling. Switch to another item first if you want to sell it.";
  Object.assign(handNote.style, { marginTop: "10px", color: "#9a947c", fontSize: "11px" });
  columns.appendChild(handNote);
  const footer = document.createElement("div");
  footer.textContent = view.chest ? "Tap a slot to move one item · E, B or Esc to close the chest" : "Click a slot, or press its key · B or Esc to leave the shop";
  Object.assign(footer.style, { marginTop: "14px", color: "#b8aa87", fontSize: "12px", textAlign: "center" });
  box.append(top, greeting, columns, footer);
  el.appendChild(box);
}

export function hideShop() {
  if (panel) panel.style.display = "none";
  lastKey = "";
}
